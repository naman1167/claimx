###############################################################################
# ClaimX — Root Terraform Orchestration
#
# This file wires together every module. Each module is a self-contained unit
# responsible for one infrastructure concern. Outputs from lower-level modules
# (VPC, IAM) are fed as inputs to higher-level modules (EKS, RDS) so there
# are no hard-coded ARNs or IDs anywhere in this codebase.
#
# Deployment order (Terraform resolves this via the dependency graph):
#   1. IAM roles (no dependencies)
#   2. ECR repositories (no dependencies)
#   3. VPC + subnets + gateways (no dependencies)
#   4. Security Groups (depends on VPC)
#   5. EKS cluster + node group (depends on VPC, SG, IAM)
#   6. RDS PostgreSQL (depends on VPC, SG)
#   7. Route53 + ACM (optional, depends on domain_name var)
###############################################################################

locals {
  name_prefix = "${var.project_name}-${var.environment}"

  common_tags = {
    Project     = var.project_name
    Environment = var.environment
    ManagedBy   = "Terraform"
  }
}

# ── Data Sources ──────────────────────────────────────────────────────────────

data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

# ── IAM ──────────────────────────────────────────────────────────────────────
# IAM roles are created first because EKS and RDS both reference them.

module "iam" {
  source = "./modules/iam"

  name_prefix    = local.name_prefix
  aws_account_id = data.aws_caller_identity.current.account_id
  aws_region     = var.aws_region
  aws_partition  = data.aws_partition.current.partition

  # ECR repos are referenced in the node role policy so pods can pull images.
  ecr_repository_arns = [
    module.ecr.frontend_repository_arn,
    module.ecr.backend_repository_arn,
  ]

  tags = local.common_tags

  depends_on = [module.ecr]
}

# ── ECR ──────────────────────────────────────────────────────────────────────
# Repositories are created before IAM so their ARNs can be referenced in the
# ECR pull policy attached to the EKS node role.

module "ecr" {
  source = "./modules/ecr"

  name_prefix            = local.name_prefix
  image_retention_count  = var.ecr_image_retention_count
  scan_on_push           = var.ecr_scan_on_push

  tags = local.common_tags
}

# ── VPC ───────────────────────────────────────────────────────────────────────
# A dedicated VPC isolates ClaimX from any other workloads in the AWS account.
# Two AZs are provisioned; each AZ gets a public subnet (for ALB and NAT) and
# a private subnet (for EKS nodes and RDS).

module "vpc" {
  source = "./modules/vpc"

  name_prefix          = local.name_prefix
  vpc_cidr             = var.vpc_cidr
  availability_zones   = var.availability_zones
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  enable_nat_gateway   = var.enable_nat_gateway
  single_nat_gateway   = var.single_nat_gateway

  tags = local.common_tags
}

# ── Security Groups ───────────────────────────────────────────────────────────
# Separate security groups for ALB, EKS control plane, worker nodes, and RDS
# implement a layered network security model. Each SG only opens ports that
# the specific tier actually needs.

module "security_groups" {
  source = "./modules/security_groups"

  name_prefix = local.name_prefix
  vpc_id      = module.vpc.vpc_id
  vpc_cidr    = var.vpc_cidr

  tags = local.common_tags
}

# ── EKS Cluster ───────────────────────────────────────────────────────────────
# EKS managed control plane + managed node group. Managed nodes mean AWS
# handles OS patching and node replacement. The cluster runs in private subnets;
# the API endpoint is private-only to eliminate internet-facing attack surface.

module "eks" {
  source = "./modules/eks"

  name_prefix         = local.name_prefix
  cluster_version     = var.eks_cluster_version
  vpc_id              = module.vpc.vpc_id
  private_subnet_ids  = module.vpc.private_subnet_ids
  public_subnet_ids   = module.vpc.public_subnet_ids

  cluster_security_group_id = module.security_groups.eks_cluster_sg_id
  node_security_group_id    = module.security_groups.eks_node_sg_id

  node_iam_role_arn    = module.iam.eks_node_role_arn
  cluster_iam_role_arn = module.iam.eks_cluster_role_arn

  node_instance_types = var.eks_node_instance_types
  node_desired_size   = var.eks_node_desired_size
  node_min_size       = var.eks_node_min_size
  node_max_size       = var.eks_node_max_size
  node_disk_size      = var.eks_node_disk_size

  tags = local.common_tags
}

# ── RDS PostgreSQL ────────────────────────────────────────────────────────────
# Managed PostgreSQL in a private subnet. Multi-AZ creates a synchronous
# standby replica in the second AZ. Automated backups are retained for 7 days.
# The master password is passed in as a sensitive variable and never stored in
# plaintext in state — Terraform marks sensitive outputs as redacted.

resource "aws_db_subnet_group" "main" {
  name       = "${local.name_prefix}-db-subnet-group"
  subnet_ids = module.vpc.private_subnet_ids

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-db-subnet-group"
  })
}

resource "aws_db_instance" "postgres" {
  identifier = "${local.name_prefix}-postgres"

  engine         = "postgres"
  engine_version = "16.2"
  instance_class = var.db_instance_class

  db_name  = var.db_name
  username = var.db_username
  password = var.db_password

  allocated_storage     = var.db_allocated_storage
  max_allocated_storage = var.db_allocated_storage * 3  # auto-scales up to 3x baseline
  storage_type          = "gp3"
  storage_encrypted     = true

  multi_az               = var.db_multi_az
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [module.security_groups.rds_sg_id]

  backup_retention_period   = var.db_backup_retention_days
  backup_window             = "02:00-03:00"         # 2–3 AM UTC = low-traffic window
  maintenance_window        = "sun:04:00-sun:05:00"  # Sunday 4–5 AM UTC

  auto_minor_version_upgrade  = true
  deletion_protection         = true    # prevents accidental terraform destroy
  skip_final_snapshot         = false
  final_snapshot_identifier   = "${local.name_prefix}-postgres-final-snapshot"

  performance_insights_enabled          = true
  performance_insights_retention_period = 7
  monitoring_interval                   = 60
  monitoring_role_arn                   = module.iam.rds_monitoring_role_arn

  enabled_cloudwatch_logs_exports = ["postgresql", "upgrade"]

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-postgres"
  })
}

# ── Application Load Balancer ─────────────────────────────────────────────────
# Internet-facing ALB in public subnets. The ALB terminates TLS (if ACM cert
# is configured) and forwards traffic to the NGINX Ingress Controller running
# on private EKS nodes. ALB health checks hit /health on the Ingress.

resource "aws_lb" "main" {
  name               = "${local.name_prefix}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [module.security_groups.alb_sg_id]
  subnets            = module.vpc.public_subnet_ids

  enable_deletion_protection       = true
  enable_cross_zone_load_balancing = true
  drop_invalid_header_fields       = true  # security: reject malformed headers

  access_logs {
    bucket  = aws_s3_bucket.alb_logs.bucket
    prefix  = "alb"
    enabled = true
  }

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-alb"
  })
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  # Redirect all HTTP to HTTPS — never serve insurance data over plain HTTP.
  default_action {
    type = "redirect"
    redirect {
      port        = "443"
      protocol    = "HTTPS"
      status_code = "HTTP_301"
    }
  }
}

resource "aws_lb_listener" "https" {
  count = var.domain_name != "" ? 1 : 0

  load_balancer_arn = aws_lb.main.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"  # TLS 1.3 preferred
  certificate_arn   = aws_acm_certificate_validation.main[0].certificate_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.ingress.arn
  }
}

resource "aws_lb_target_group" "ingress" {
  name        = "${local.name_prefix}-ingress-tg"
  port        = 30080   # NodePort exposed by NGINX Ingress DaemonSet
  protocol    = "HTTP"
  vpc_id      = module.vpc.vpc_id
  target_type = "instance"

  health_check {
    enabled             = true
    healthy_threshold   = 2
    unhealthy_threshold = 3
    timeout             = 5
    interval            = 30
    path                = "/healthz"
    matcher             = "200"
  }

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-ingress-tg"
  })
}

# ── ALB Access Log Bucket ─────────────────────────────────────────────────────

resource "aws_s3_bucket" "alb_logs" {
  bucket        = "${local.name_prefix}-alb-logs-${data.aws_caller_identity.current.account_id}"
  force_destroy = false

  tags = merge(local.common_tags, { Name = "${local.name_prefix}-alb-logs" })
}

resource "aws_s3_bucket_versioning" "alb_logs" {
  bucket = aws_s3_bucket.alb_logs.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "alb_logs" {
  bucket = aws_s3_bucket.alb_logs.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "alb_logs" {
  bucket = aws_s3_bucket.alb_logs.id
  rule {
    id     = "expire-old-logs"
    status = "Enabled"
    filter {}
    expiration { days = 90 }
  }
}

resource "aws_s3_bucket_public_access_block" "alb_logs" {
  bucket                  = aws_s3_bucket.alb_logs.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Allow ELB service account to write access logs.
data "aws_elb_service_account" "main" {}

resource "aws_s3_bucket_policy" "alb_logs" {
  bucket = aws_s3_bucket.alb_logs.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { AWS = data.aws_elb_service_account.main.arn }
      Action    = "s3:PutObject"
      Resource  = "${aws_s3_bucket.alb_logs.arn}/alb/AWSLogs/${data.aws_caller_identity.current.account_id}/*"
    }]
  })
}

# ── ACM Certificate (optional) ────────────────────────────────────────────────

resource "aws_acm_certificate" "main" {
  count             = var.domain_name != "" ? 1 : 0
  domain_name       = var.domain_name
  subject_alternative_names = ["*.${var.domain_name}"]
  validation_method = "DNS"

  lifecycle { create_before_destroy = true }

  tags = merge(local.common_tags, { Name = "${local.name_prefix}-cert" })
}

resource "aws_route53_zone" "main" {
  count = var.domain_name != "" ? 1 : 0
  name  = var.domain_name
  tags  = local.common_tags
}

resource "aws_route53_record" "cert_validation" {
  for_each = var.domain_name != "" ? {
    for dvo in aws_acm_certificate.main[0].domain_validation_options :
    dvo.domain_name => {
      name   = dvo.resource_record_name
      record = dvo.resource_record_value
      type   = dvo.resource_record_type
    }
  } : {}

  allow_overwrite = true
  name            = each.value.name
  records         = [each.value.record]
  ttl             = 60
  type            = each.value.type
  zone_id         = aws_route53_zone.main[0].zone_id
}

resource "aws_acm_certificate_validation" "main" {
  count                   = var.domain_name != "" ? 1 : 0
  certificate_arn         = aws_acm_certificate.main[0].arn
  validation_record_fqdns = [for r in aws_route53_record.cert_validation : r.fqdn]
}

resource "aws_route53_record" "app" {
  count   = var.domain_name != "" ? 1 : 0
  zone_id = aws_route53_zone.main[0].zone_id
  name    = var.domain_name
  type    = "A"

  alias {
    name                   = aws_lb.main.dns_name
    zone_id                = aws_lb.main.zone_id
    evaluate_target_health = true
  }
}

# ── CloudWatch Log Group ──────────────────────────────────────────────────────
# Centralised log group for EKS control-plane logs (API server, scheduler,
# controller-manager, audit). Application logs are shipped by Fluent Bit.

resource "aws_cloudwatch_log_group" "eks" {
  name              = "/aws/eks/${local.name_prefix}/cluster"
  retention_in_days = 30

  tags = merge(local.common_tags, { Name = "${local.name_prefix}-eks-logs" })
}

resource "aws_cloudwatch_log_group" "application" {
  name              = "/claimx/${var.environment}/application"
  retention_in_days = 90  # insurance audit trail — keep longer than infra logs

  tags = merge(local.common_tags, { Name = "${local.name_prefix}-app-logs" })
}
