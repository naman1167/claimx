# ClaimX — Terraform Infrastructure as Code

## Deliverable #2: Terraform Automation

---

## 1. Overview

ClaimX uses **Terraform** to provision and manage AWS infrastructure in a modular, repeatable manner.

### Infrastructure Provisioned:

| Resource | Module | Purpose |
|----------|--------|---------|
| VPC | `modules/vpc/` | Network isolation with public/private subnets |
| EKS Cluster | `modules/eks/` | Kubernetes cluster for container orchestration |
| ECR Repositories | `modules/ecr/` | Docker image registry |
| IAM Roles | `modules/iam/` | Service account permissions |
| Security Groups | `modules/security_groups/` | Network access control |

---

## 2. Module Structure

```
terraform/
├── main.tf                    # Root module — calls all child modules
├── provider.tf                # AWS provider configuration
├── variables.tf               # Input variable definitions
├── outputs.tf                 # Output value definitions
├── terraform.tfvars.example   # Example variable values
│
└── modules/
    ├── vpc/                   # Virtual Private Cloud
    │   ├── main.tf            # VPC, subnets, route tables, NAT
    │   ├── variables.tf
    │   └── outputs.tf
    │
    ├── eks/                   # Elastic Kubernetes Service
    │   ├── main.tf            # EKS cluster, node groups
    │   ├── variables.tf
    │   └── outputs.tf
    │
    ├── ecr/                   # Elastic Container Registry
    │   ├── main.tf            # Repository creation, lifecycle
    │   ├── variables.tf
    │   └── outputs.tf
    │
    ├── iam/                   # Identity & Access Management
    │   ├── main.tf            # Roles, policies, service accounts
    │   ├── variables.tf
    │   └── outputs.tf
    │
    └── security_groups/       # Network Security
        ├── main.tf            # Ingress/egress rules
        ├── variables.tf
        └── outputs.tf
```

---

## 3. VPC Module

### Architecture

```
VPC (10.0.0.0/16)
├── Public Subnets (2 AZs)
│   ├── 10.0.1.0/24 (ap-south-1a) ── Internet Gateway
│   └── 10.0.2.0/24 (ap-south-1b) ── ALB, NAT Gateway
│
└── Private Subnets (2 AZs)
    ├── 10.0.10.0/24 (ap-south-1a) ── EKS Nodes, Pods
    └── 10.0.20.0/24 (ap-south-1b) ── EKS Nodes, Pods
```

### Resources Created:

| Resource | Count | Purpose |
|----------|-------|---------|
| VPC | 1 | Isolated network |
| Public Subnets | 2 | Load balancer, NAT |
| Private Subnets | 2 | EKS workloads |
| Internet Gateway | 1 | Public internet access |
| NAT Gateway | 1 | Private subnet outbound |
| Route Tables | 2 | Public + private routing |
| EIP | 1 | Static IP for NAT |

---

## 4. EKS Module

### Cluster Configuration:

| Setting | Value |
|---------|-------|
| Kubernetes Version | 1.29 |
| Node Instance Type | t3.medium |
| Min Nodes | 2 |
| Max Nodes | 5 |
| Desired Nodes | 3 |
| Disk Size | 50 GB |
| AMI Type | AL2_x86_64 |

### Node Group Features:

- **Auto-scaling:** 2-5 nodes based on demand
- **Managed node groups:** AWS handles OS updates, patching
- **Private networking:** Nodes in private subnets only
- **IAM OIDC:** Service account role binding for pods

---

## 5. ECR Module

### Repositories:

| Repository | Purpose |
|-----------|---------|
| `claimx-backend` | FastAPI backend images |
| `claimx-frontend` | React frontend images |

### Lifecycle Policy:

```json
{
  "rules": [
    {
      "description": "Keep only last 10 images",
      "selection": {
        "tagStatus": "any",
        "countType": "imageCountMoreThan",
        "countNumber": 10
      },
      "action": {
        "type": "expire"
      }
    }
  ]
}
```

---

## 6. Input Variables

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `aws_region` | string | `ap-south-1` | AWS region (Mumbai) |
| `project_name` | string | `claimx` | Project identifier |
| `environment` | string | `production` | Environment name |
| `vpc_cidr` | string | `10.0.0.0/16` | VPC CIDR block |
| `eks_cluster_version` | string | `1.29` | K8s version |
| `eks_node_instance_type` | string | `t3.medium` | Worker node type |
| `eks_min_nodes` | number | `2` | Minimum nodes |
| `eks_max_nodes` | number | `5` | Maximum nodes |
| `eks_desired_nodes` | number | `3` | Desired nodes |

---

## 7. Outputs

| Output | Description |
|--------|-------------|
| `vpc_id` | VPC identifier |
| `public_subnet_ids` | Public subnet IDs |
| `private_subnet_ids` | Private subnet IDs |
| `eks_cluster_endpoint` | EKS API server URL |
| `eks_cluster_name` | EKS cluster name |
| `ecr_backend_url` | Backend ECR repository URL |
| `ecr_frontend_url` | Frontend ECR repository URL |
| `eks_node_group_role_arn` | Node IAM role ARN |

---

## 8. Terraform Commands

```bash
# Initialize Terraform (download providers & modules)
cd terraform/
terraform init

# Preview changes
terraform plan -var-file="terraform.tfvars"

# Apply infrastructure changes
terraform apply -var-file="terraform.tfvars"

# Destroy all resources
terraform destroy -var-file="terraform.tfvars"

# Show current state
terraform show

# List all managed resources
terraform state list

# Format all .tf files
terraform fmt -recursive
```

---

## 9. State Management

```
Remote State Configuration:
┌─────────────────────────────────────┐
│         S3 Bucket                    │
│  Bucket: claimx-terraform-state     │
│  Key: production/terraform.tfstate  │
│  Region: ap-south-1                 │
│  Encryption: AES-256                │
│  Versioning: Enabled                │
└─────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│         DynamoDB Table              │
│  Table: claimx-terraform-locks     │
│  Purpose: State locking             │
│  Prevents concurrent modifications  │
└─────────────────────────────────────┘
```

---

## 10. Security Considerations

| Practice | Implementation |
|----------|---------------|
| ✅ No secrets in code | Variables use `sensitive = true` |
| ✅ State encryption | S3 server-side encryption |
| ✅ State locking | DynamoDB prevents race conditions |
| ✅ Least privilege | IAM roles follow minimal access |
| ✅ Private subnets | EKS nodes not directly accessible |
| ✅ Security groups | Restrictive ingress/egress rules |
| ✅ Example tfvars | `.tfvars.example` — actual file git-ignored |
