###############################################################################
# Module: IAM
#
# Implements least-privilege IAM for every ClaimX component.
#
# Roles created:
#   1. eks_cluster_role   — Used by the EKS control plane to manage AWS resources
#                           (create/delete ENIs, call EC2/ELB APIs)
#   2. eks_node_role      — Used by EC2 instances (worker nodes) to:
#                           - Pull images from ECR
#                           - Send logs to CloudWatch
#                           - Register with SSM (no SSH key needed)
#                           - Participate in Cluster Autoscaler scaling decisions
#   3. rds_monitoring_role — Allows RDS Enhanced Monitoring to publish metrics
#   4. pod_execution_role  — IRSA base for pods that need AWS API access
#                            (future: S3 for document storage, SES for email)
#
# IRSA (IAM Roles for Service Accounts):
#   Instead of giving all pods node-level AWS permissions, IRSA maps a
#   Kubernetes ServiceAccount to a specific IAM Role. The pod assumes that
#   role via a projected service account token. This means:
#   - A compromised frontend pod cannot access S3 or RDS
#   - A compromised backend pod only gets the permissions it needs
###############################################################################

# ── EKS Cluster Role ──────────────────────────────────────────────────────────

resource "aws_iam_role" "eks_cluster" {
  name = "${var.name_prefix}-eks-cluster-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "eks.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = var.tags
}

resource "aws_iam_role_policy_attachment" "eks_cluster_policy" {
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/AmazonEKSClusterPolicy"
  role       = aws_iam_role.eks_cluster.name
}

resource "aws_iam_role_policy_attachment" "eks_vpc_resource_controller" {
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/AmazonEKSVPCResourceController"
  role       = aws_iam_role.eks_cluster.name
}

# ── EKS Node Role ─────────────────────────────────────────────────────────────

resource "aws_iam_role" "eks_node" {
  name = "${var.name_prefix}-eks-node-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = var.tags
}

# Required managed policies for EKS worker nodes
resource "aws_iam_role_policy_attachment" "eks_worker_node_policy" {
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/AmazonEKSWorkerNodePolicy"
  role       = aws_iam_role.eks_node.name
}

resource "aws_iam_role_policy_attachment" "eks_cni_policy" {
  # VPC CNI plugin — manages pod networking (assigns VPC IPs to pods)
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/AmazonEKS_CNI_Policy"
  role       = aws_iam_role.eks_node.name
}

resource "aws_iam_role_policy_attachment" "ecr_readonly" {
  # Allows nodes to pull images from ECR without explicit credentials
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
  role       = aws_iam_role.eks_node.name
}

resource "aws_iam_role_policy_attachment" "ssm_managed_instance" {
  # Allows SSH-less access via SSM Session Manager instead of bastion hosts
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/AmazonSSMManagedInstanceCore"
  role       = aws_iam_role.eks_node.name
}

resource "aws_iam_role_policy_attachment" "cloudwatch_agent" {
  # CloudWatch agent on nodes sends system-level metrics (CPU, mem, disk)
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/CloudWatchAgentServerPolicy"
  role       = aws_iam_role.eks_node.name
}

# Inline policy for Cluster Autoscaler — nodes need to describe their own ASG
resource "aws_iam_role_policy" "cluster_autoscaler" {
  name = "${var.name_prefix}-cluster-autoscaler"
  role = aws_iam_role.eks_node.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "autoscaling:DescribeAutoScalingGroups",
          "autoscaling:DescribeAutoScalingInstances",
          "autoscaling:DescribeLaunchConfigurations",
          "autoscaling:DescribeScalingActivities",
          "autoscaling:DescribeTags",
          "autoscaling:SetDesiredCapacity",
          "autoscaling:TerminateInstanceInAutoScalingGroup",
          "ec2:DescribeLaunchTemplateVersions",
          "ec2:DescribeInstanceTypes"
        ]
        Resource = "*"
      }
    ]
  })
}

# ECR-specific policy — limits pull to ClaimX repositories only (defense in depth)
resource "aws_iam_role_policy" "ecr_pull" {
  name = "${var.name_prefix}-ecr-pull"
  role = aws_iam_role.eks_node.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchGetImage",
          "ecr:BatchCheckLayerAvailability",
          "ecr:GetAuthorizationToken"
        ]
        Resource = concat(var.ecr_repository_arns, ["*"])
      }
    ]
  })
}

# ── IRSA: OIDC Provider ───────────────────────────────────────────────────────
# The EKS cluster exposes an OIDC endpoint. AWS STS trusts tokens signed by
# this endpoint, enabling pods to assume IAM roles without static credentials.
# This is provisioned here so it can be referenced by IRSA role bindings.

data "tls_certificate" "eks_oidc" {
  url = var.eks_oidc_issuer_url
}

resource "aws_iam_openid_connect_provider" "eks" {
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = [data.tls_certificate.eks_oidc.certificates[0].sha1_fingerprint]
  url             = var.eks_oidc_issuer_url

  tags = var.tags
}

# ── IRSA: Backend Service Account Role ───────────────────────────────────────
# The ClaimX backend pod assumes this role. Add policies here as new AWS
# integrations are added (S3 for documents, SES for email notifications, etc.)

resource "aws_iam_role" "backend_pod" {
  name = "${var.name_prefix}-backend-pod-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Federated = aws_iam_openid_connect_provider.eks.arn
      }
      Action = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "${replace(aws_iam_openid_connect_provider.eks.url, "https://", "")}:sub" = "system:serviceaccount:claimx:claimx-backend"
          "${replace(aws_iam_openid_connect_provider.eks.url, "https://", "")}:aud" = "sts.amazonaws.com"
        }
      }
    }]
  })

  tags = var.tags
}

# Backend needs CloudWatch Logs write access for structured application logs
resource "aws_iam_role_policy" "backend_cloudwatch" {
  name = "${var.name_prefix}-backend-cloudwatch"
  role = aws_iam_role.backend_pod.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogStreams"
      ]
      Resource = "arn:${var.aws_partition}:logs:${var.aws_region}:${var.aws_account_id}:log-group:/claimx/*"
    }]
  })
}

# ── RDS Enhanced Monitoring Role ──────────────────────────────────────────────

resource "aws_iam_role" "rds_monitoring" {
  name = "${var.name_prefix}-rds-monitoring-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "monitoring.rds.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  tags = var.tags
}

resource "aws_iam_role_policy_attachment" "rds_monitoring" {
  policy_arn = "arn:${var.aws_partition}:iam::aws:policy/service-role/AmazonRDSEnhancedMonitoringRole"
  role       = aws_iam_role.rds_monitoring.name
}
