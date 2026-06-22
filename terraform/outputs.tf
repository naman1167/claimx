###############################################################################
# ClaimX — Root Outputs
#
# These values are consumed by:
#   - CI/CD pipelines (cluster name, ECR URLs for docker push)
#   - kubectl configuration (cluster endpoint, certificate)
#   - Kubernetes manifests (rendered via Helm or kubectl -f)
#   - Monitoring stack (RDS endpoint for Prometheus exporter)
###############################################################################

# ── VPC ──────────────────────────────────────────────────────────────────────

output "vpc_id" {
  description = "ID of the ClaimX VPC. Used by supplementary modules (e.g., Vault, ELK)."
  value       = module.vpc.vpc_id
}

output "private_subnet_ids" {
  description = "Private subnet IDs. Pass to RDS, ElastiCache, and future internal services."
  value       = module.vpc.private_subnet_ids
}

output "public_subnet_ids" {
  description = "Public subnet IDs. Pass to additional ALBs or CloudFront origins."
  value       = module.vpc.public_subnet_ids
}

# ── EKS ──────────────────────────────────────────────────────────────────────

output "eks_cluster_name" {
  description = "EKS cluster name. Used in aws eks update-kubeconfig and CI scripts."
  value       = module.eks.cluster_name
}

output "eks_cluster_endpoint" {
  description = "HTTPS endpoint for the Kubernetes API server."
  value       = module.eks.cluster_endpoint
  sensitive   = true  # don't expose API endpoint in CI logs
}

output "eks_cluster_certificate_authority" {
  description = "Base64-encoded cluster CA certificate. Required for kubectl authentication."
  value       = module.eks.cluster_certificate_authority
  sensitive   = true
}

output "eks_node_group_role_arn" {
  description = "IAM role ARN for the managed node group. Grant additional policies here."
  value       = module.iam.eks_node_role_arn
}

output "kubeconfig_command" {
  description = "Run this command to configure kubectl for the ClaimX cluster."
  value       = "aws eks update-kubeconfig --region ${var.aws_region} --name ${module.eks.cluster_name}"
}

# ── ECR ──────────────────────────────────────────────────────────────────────

output "ecr_frontend_url" {
  description = "Full ECR URL for the frontend image. Use in docker build/push commands."
  value       = module.ecr.frontend_repository_url
}

output "ecr_backend_url" {
  description = "Full ECR URL for the backend image. Use in docker build/push commands."
  value       = module.ecr.backend_repository_url
}

output "ecr_registry" {
  description = "ECR registry hostname (account.dkr.ecr.region.amazonaws.com). Used in docker login."
  value       = module.ecr.registry_url
}

# ── Database ─────────────────────────────────────────────────────────────────

output "rds_endpoint" {
  description = "RDS PostgreSQL endpoint. Used in Kubernetes Secret and Prometheus RDS exporter."
  value       = aws_db_instance.postgres.endpoint
  sensitive   = true
}

output "rds_port" {
  description = "RDS PostgreSQL port (always 5432 for PostgreSQL)."
  value       = aws_db_instance.postgres.port
}

output "rds_database_name" {
  description = "Database name on the RDS instance."
  value       = aws_db_instance.postgres.db_name
}

# ── Load Balancer ─────────────────────────────────────────────────────────────

output "alb_dns_name" {
  description = "ALB DNS name. Point Route53 CNAME or A-alias here if domain_name is not set."
  value       = aws_lb.main.dns_name
}

output "alb_zone_id" {
  description = "Route53 hosted zone ID of the ALB. Required for alias records."
  value       = aws_lb.main.zone_id
}

# ── Misc ──────────────────────────────────────────────────────────────────────

output "aws_account_id" {
  description = "Current AWS account ID. Useful for constructing ARNs in CI scripts."
  value       = data.aws_caller_identity.current.account_id
}

output "aws_region" {
  description = "Deployed AWS region."
  value       = var.aws_region
}
