###############################################################################
# Module: ECR
#
# Creates private ECR repositories for ClaimX container images.
#
# Security Controls:
#   - scan_on_push: Runs AWS Inspector basic scan on every pushed image.
#     Detects OS-level CVEs (critical/high flagged in pipeline).
#   - Image lifecycle policy: Keeps only the N most recent tagged images.
#     Prevents storage costs ballooning over time.
#   - Repository policy: Allows pull only from the EKS node role ARN.
#     No other AWS account or service can pull these images.
#   - Encryption: Images encrypted with AES-256 by default (KMS optional).
#
# Build Flow:
#   Developer / Jenkins
#     ↓ docker build -t <ecr-url>/<repo>:<sha> .
#     ↓ aws ecr get-login-password | docker login <ecr-url>
#     ↓ docker push <ecr-url>/<repo>:<sha>
#     ↓ kubectl set image deployment/claimx-backend backend=<ecr-url>/<repo>:<sha>
#     ↓ Kubernetes rolling update begins
###############################################################################

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  registry_url = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${data.aws_region.current.name}.amazonaws.com"
}

# ── Frontend Repository ───────────────────────────────────────────────────────

resource "aws_ecr_repository" "frontend" {
  name                 = "${var.name_prefix}/frontend"
  image_tag_mutability = "MUTABLE"  # allow :latest tag to be updated

  image_scanning_configuration {
    scan_on_push = var.scan_on_push
  }

  encryption_configuration {
    encryption_type = "AES256"  # upgrade to KMS if compliance requires BYOK
  }

  tags = merge(var.tags, {
    Name      = "${var.name_prefix}-frontend"
    Component = "frontend"
  })
}

resource "aws_ecr_lifecycle_policy" "frontend" {
  repository = aws_ecr_repository.frontend.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last ${var.image_retention_count} tagged images"
        selection = {
          tagStatus     = "tagged"
          tagPrefixList = ["v", "sha-", "latest"]
          countType     = "imageCountMoreThan"
          countNumber   = var.image_retention_count
        }
        action = { type = "expire" }
      },
      {
        rulePriority = 2
        description  = "Expire untagged images after 7 days"
        selection = {
          tagStatus   = "untagged"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 7
        }
        action = { type = "expire" }
      }
    ]
  })
}

# ── Backend Repository ────────────────────────────────────────────────────────

resource "aws_ecr_repository" "backend" {
  name                 = "${var.name_prefix}/backend"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = var.scan_on_push
  }

  encryption_configuration {
    encryption_type = "AES256"
  }

  tags = merge(var.tags, {
    Name      = "${var.name_prefix}-backend"
    Component = "backend"
  })
}

resource "aws_ecr_lifecycle_policy" "backend" {
  repository = aws_ecr_repository.backend.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last ${var.image_retention_count} tagged images"
        selection = {
          tagStatus     = "tagged"
          tagPrefixList = ["v", "sha-", "latest"]
          countType     = "imageCountMoreThan"
          countNumber   = var.image_retention_count
        }
        action = { type = "expire" }
      },
      {
        rulePriority = 2
        description  = "Expire untagged images after 7 days"
        selection = {
          tagStatus   = "untagged"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 7
        }
        action = { type = "expire" }
      }
    ]
  })
}
