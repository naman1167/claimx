###############################################################################
# Module: VPC
#
# Creates the complete network foundation for ClaimX:
#
#   PUBLIC TIER  (one subnet per AZ)
#     ├── Internet Gateway  — ingress/egress for internet-routable resources
#     ├── Application Load Balancer (provisioned in root module)
#     └── NAT Gateway(s)   — allows private-subnet resources to reach internet
#
#   PRIVATE TIER  (one subnet per AZ)
#     ├── EKS Worker Nodes — never directly reachable from internet
#     ├── RDS PostgreSQL   — database only accessible from within VPC
#     └── Future: ElastiCache, EFS, Vault
#
# CIDR Design (default):
#   VPC:     10.0.0.0/16  (65,534 usable addresses)
#   Public:  10.0.1.0/24, 10.0.2.0/24  (254 each — more than enough for ALBs)
#   Private: 10.0.10.0/24, 10.0.11.0/24  (254 each — EKS pods use secondary CIDRs)
#
# EKS Subnet Tags:
#   kubernetes.io/role/elb = 1        → ALB can autodiscover public subnets
#   kubernetes.io/role/internal-elb = 1 → Internal NLB autodiscovery
#   These tags are REQUIRED by the AWS Load Balancer Controller.
###############################################################################

data "aws_region" "current" {}

# ── VPC ──────────────────────────────────────────────────────────────────────

resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true   # required for EKS node registration
  enable_dns_hostnames = true   # required for RDS and EKS service discovery

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-vpc"
    # EKS cluster name tag — required for the AWS Load Balancer Controller
    "kubernetes.io/cluster/${var.name_prefix}-eks" = "shared"
  })
}

# ── Internet Gateway ──────────────────────────────────────────────────────────
# One IGW per VPC. All traffic destined for 0.0.0.0/0 from public subnets
# routes through here.

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-igw"
  })
}

# ── Public Subnets ────────────────────────────────────────────────────────────

resource "aws_subnet" "public" {
  count = length(var.availability_zones)

  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.public_subnet_cidrs[count.index]
  availability_zone       = var.availability_zones[count.index]
  map_public_ip_on_launch = true  # instances launched here get a public IP

  tags = merge(var.tags, {
    Name                                                    = "${var.name_prefix}-public-${var.availability_zones[count.index]}"
    Tier                                                    = "public"
    "kubernetes.io/cluster/${var.name_prefix}-eks"          = "shared"
    "kubernetes.io/role/elb"                                = "1"   # AWS LBC autodiscovery
  })
}

# ── Private Subnets ───────────────────────────────────────────────────────────

resource "aws_subnet" "private" {
  count = length(var.availability_zones)

  vpc_id            = aws_vpc.main.id
  cidr_block        = var.private_subnet_cidrs[count.index]
  availability_zone = var.availability_zones[count.index]

  tags = merge(var.tags, {
    Name                                                    = "${var.name_prefix}-private-${var.availability_zones[count.index]}"
    Tier                                                    = "private"
    "kubernetes.io/cluster/${var.name_prefix}-eks"          = "shared"
    "kubernetes.io/role/internal-elb"                       = "1"  # AWS LBC internal ALB
  })
}

# ── Elastic IPs for NAT Gateways ──────────────────────────────────────────────
# One EIP per NAT Gateway. EIPs can be whitelisted by third-party APIs.

resource "aws_eip" "nat" {
  count  = var.enable_nat_gateway ? (var.single_nat_gateway ? 1 : length(var.availability_zones)) : 0
  domain = "vpc"

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-nat-eip-${count.index + 1}"
  })

  depends_on = [aws_internet_gateway.main]
}

# ── NAT Gateways ─────────────────────────────────────────────────────────────
# NAT Gateways allow EKS nodes in private subnets to:
#   - Pull container images from ECR (via PrivateLink or NAT)
#   - Call AWS APIs (CloudWatch, S3, SSM)
#   - Download OS updates
#
# single_nat_gateway = true:  One NAT in AZ-a. Cheaper (~$32/month vs ~$64).
#                              AZ-b nodes lose internet if AZ-a NAT fails.
# single_nat_gateway = false: One NAT per AZ. Full redundancy. Recommended for prod.

resource "aws_nat_gateway" "main" {
  count = var.enable_nat_gateway ? (var.single_nat_gateway ? 1 : length(var.availability_zones)) : 0

  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-nat-${count.index + 1}"
  })

  depends_on = [aws_internet_gateway.main]
}

# ── Route Tables ──────────────────────────────────────────────────────────────

# Public route table: 0.0.0.0/0 → Internet Gateway
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = merge(var.tags, { Name = "${var.name_prefix}-rt-public" })
}

resource "aws_route_table_association" "public" {
  count          = length(var.availability_zones)
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# Private route tables: 0.0.0.0/0 → NAT Gateway
# Each private subnet gets its own route table pointing at the NAT in the same AZ.
# If single_nat_gateway is true, all private subnets point at the single NAT.

resource "aws_route_table" "private" {
  count  = length(var.availability_zones)
  vpc_id = aws_vpc.main.id

  dynamic "route" {
    for_each = var.enable_nat_gateway ? [1] : []
    content {
      cidr_block     = "0.0.0.0/0"
      nat_gateway_id = var.single_nat_gateway ? aws_nat_gateway.main[0].id : aws_nat_gateway.main[count.index].id
    }
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-rt-private-${var.availability_zones[count.index]}"
  })
}

resource "aws_route_table_association" "private" {
  count          = length(var.availability_zones)
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

# ── VPC Flow Logs ─────────────────────────────────────────────────────────────
# Captures all IP traffic metadata. Required for security incident investigation
# and insurance regulatory compliance. Stored in CloudWatch for 30 days.

resource "aws_flow_log" "main" {
  vpc_id          = aws_vpc.main.id
  traffic_type    = "ALL"   # capture ACCEPT, REJECT, and ALL
  iam_role_arn    = aws_iam_role.flow_logs.arn
  log_destination = aws_cloudwatch_log_group.flow_logs.arn

  tags = merge(var.tags, { Name = "${var.name_prefix}-flow-logs" })
}

resource "aws_cloudwatch_log_group" "flow_logs" {
  name              = "/aws/vpc/${var.name_prefix}/flow-logs"
  retention_in_days = 30

  tags = var.tags
}

resource "aws_iam_role" "flow_logs" {
  name = "${var.name_prefix}-vpc-flow-logs-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "vpc-flow-logs.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = var.tags
}

resource "aws_iam_role_policy" "flow_logs" {
  name = "${var.name_prefix}-vpc-flow-logs-policy"
  role = aws_iam_role.flow_logs.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams"
      ]
      Resource = "*"
    }]
  })
}
