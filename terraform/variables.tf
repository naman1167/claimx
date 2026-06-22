###############################################################################
# ClaimX — Root Variable Definitions
#
# All configurable inputs live here. Defaults are set for production-Mumbai.
# Override via terraform.tfvars or environment-specific .tfvars files.
###############################################################################

# ── General ──────────────────────────────────────────────────────────────────

variable "aws_region" {
  description = "AWS region for all resources. ap-south-1 = Mumbai (recommended for Indian insurance workloads)."
  type        = string
  default     = "ap-south-1"
}

variable "environment" {
  description = "Deployment environment: production | staging | development"
  type        = string
  default     = "production"

  validation {
    condition     = contains(["production", "staging", "development"], var.environment)
    error_message = "environment must be one of: production, staging, development."
  }
}

variable "project_name" {
  description = "Short project identifier used in resource names and tags."
  type        = string
  default     = "claimx"
}

# ── VPC ──────────────────────────────────────────────────────────────────────

variable "vpc_cidr" {
  description = "CIDR block for the VPC. /16 gives 65,536 addresses — sufficient headroom for EKS node expansion."
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "List of AZs to deploy into. Minimum 2 for HA; 3 recommended for production."
  type        = list(string)
  default     = ["ap-south-1a", "ap-south-1b"]
}

variable "public_subnet_cidrs" {
  description = "CIDRs for public subnets (ALB, NAT Gateways). One per AZ."
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDRs for private subnets (EKS nodes, RDS). One per AZ."
  type        = list(string)
  default     = ["10.0.10.0/24", "10.0.11.0/24"]
}

variable "enable_nat_gateway" {
  description = "Create NAT Gateways so private-subnet nodes can pull images and reach AWS APIs."
  type        = bool
  default     = true
}

variable "single_nat_gateway" {
  description = "Use a single NAT Gateway instead of one per AZ. Saves ~$32/month but removes AZ redundancy. Set false for production."
  type        = bool
  default     = false
}

# ── EKS ──────────────────────────────────────────────────────────────────────

variable "eks_cluster_version" {
  description = "Kubernetes version for EKS control plane. Pin to a stable version; upgrade explicitly."
  type        = string
  default     = "1.29"
}

variable "eks_node_instance_types" {
  description = "EC2 instance types for the default managed node group. t3.medium is minimum for stable EKS operation."
  type        = list(string)
  default     = ["t3.medium"]
}

variable "eks_node_desired_size" {
  description = "Desired node count on cluster creation."
  type        = number
  default     = 2
}

variable "eks_node_min_size" {
  description = "Minimum node count. Keep ≥ 2 so there is always a node in each AZ."
  type        = number
  default     = 2
}

variable "eks_node_max_size" {
  description = "Maximum node count the Cluster Autoscaler may scale to."
  type        = number
  default     = 6
}

variable "eks_node_disk_size" {
  description = "Root EBS volume size in GB for each worker node."
  type        = number
  default     = 50
}

# ── ECR ──────────────────────────────────────────────────────────────────────

variable "ecr_image_retention_count" {
  description = "Number of image tags to retain per ECR repository. Older images are auto-purged."
  type        = number
  default     = 20
}

variable "ecr_scan_on_push" {
  description = "Enable ECR basic scanning on every image push. Finds OS-level CVEs at no extra cost."
  type        = bool
  default     = true
}

# ── Database ─────────────────────────────────────────────────────────────────

variable "db_instance_class" {
  description = "RDS instance class for PostgreSQL. db.t3.medium is baseline; scale up for production IOPS."
  type        = string
  default     = "db.t3.medium"
}

variable "db_name" {
  description = "PostgreSQL database name."
  type        = string
  default     = "claimx_db"
}

variable "db_username" {
  description = "Master PostgreSQL username. Do NOT use 'postgres' or 'admin' — reserved by RDS."
  type        = string
  default     = "claimx_master"
  sensitive   = true
}

variable "db_password" {
  description = "Master PostgreSQL password. Must be ≥ 16 characters. Set via TF_VAR_db_password env var, never in tfvars."
  type        = string
  sensitive   = true
}

variable "db_allocated_storage" {
  description = "Initial RDS storage in GB. Storage auto-scales up; it never auto-scales down."
  type        = number
  default     = 100
}

variable "db_backup_retention_days" {
  description = "Days to retain automated RDS backups. Insurance regulations typically require ≥ 7."
  type        = number
  default     = 7
}

variable "db_multi_az" {
  description = "Enable RDS Multi-AZ for synchronous standby. Required for production HA."
  type        = bool
  default     = true
}

# ── Application ───────────────────────────────────────────────────────────────

variable "domain_name" {
  description = "Root domain name for Route53 and ACM. Leave empty to skip DNS/TLS configuration."
  type        = string
  default     = ""
}

variable "backend_image_tag" {
  description = "ECR image tag for the backend container. Set by CI to the Git commit SHA."
  type        = string
  default     = "latest"
}

variable "frontend_image_tag" {
  description = "ECR image tag for the frontend container. Set by CI to the Git commit SHA."
  type        = string
  default     = "latest"
}

variable "app_secret_key" {
  description = "JWT signing secret. Min 32 chars. Set via TF_VAR_app_secret_key env var."
  type        = string
  sensitive   = true
}

variable "admin_email" {
  description = "Bootstrap admin account email."
  type        = string
  default     = "admin@claimx.com"
}

variable "admin_password" {
  description = "Bootstrap admin account password. Set via TF_VAR_admin_password env var."
  type        = string
  sensitive   = true
}
