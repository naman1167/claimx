# ClaimX — Phase 2: Cloud Architecture

## 1. High-Level AWS Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                       AWS ap-south-1 (Mumbai)                       │
│                                                                     │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                    VPC: 10.0.0.0/16                          │   │
│  │                                                              │   │
│  │  ┌─────────────────────┐  ┌─────────────────────┐           │   │
│  │  │  Public Subnet AZ-A │  │  Public Subnet AZ-B │           │   │
│  │  │  10.0.1.0/24        │  │  10.0.2.0/24        │           │   │
│  │  │  ┌───────────────┐  │  │  ┌───────────────┐  │           │   │
│  │  │  │  NAT Gateway  │  │  │  │  NAT Gateway  │  │           │   │
│  │  │  └───────────────┘  │  │  └───────────────┘  │           │   │
│  │  └──────────┬──────────┘  └──────────┬──────────┘           │   │
│  │       ALB (spans both public subnets)                        │   │
│  │             │                                                │   │
│  │  ┌──────────▼──────────┐  ┌─────────────────────┐           │   │
│  │  │ Private Subnet AZ-A │  │ Private Subnet AZ-B │           │   │
│  │  │ 10.0.10.0/24        │  │ 10.0.11.0/24        │           │   │
│  │  │  EKS Node           │  │  EKS Node           │           │   │
│  │  │  ┌─────────────┐    │  │  ┌─────────────┐   │           │   │
│  │  │  │ Frontend Pod│    │  │  │ Frontend Pod│   │           │   │
│  │  │  │ Backend Pod │    │  │  │ Backend Pod │   │           │   │
│  │  │  │ Ingress Pod │    │  │  │ Ingress Pod │   │           │   │
│  │  │  └─────────────┘    │  │  └─────────────┘   │           │   │
│  │  │  RDS PostgreSQL      │  │  RDS Standby        │           │   │
│  │  │  (Primary)          │  │  (Multi-AZ)         │           │   │
│  │  └─────────────────────┘  └─────────────────────┘           │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ECR  │  Route53  │  ACM  │  CloudWatch  │  IAM (IRSA)             │
└─────────────────────────────────────────────────────────────────────┘
```

## 2. Traffic Flow

```
User (Browser)
    │ HTTPS :443
    ▼
Route53 A-alias → ALB
    │
ACM (TLS terminated at ALB)
    │ HTTP :30080 NodePort
    ▼
NGINX Ingress Controller (private subnet nodes)
    │
    ├── /api/*  ─────────────────────────────────────────┐
    │                                                     ▼
    │                                  claimx-backend Service :8000
    │                                                     │
    │                                                     ▼
    │                                  FastAPI Pod (uvicorn)
    │                                                     │
    │                                                     ▼
    │                                  RDS PostgreSQL (private subnet)
    │
    └── /*  ──────────────────────────────────────────────┐
                                                          ▼
                                       claimx-frontend Service :80
                                                          │
                                                          ▼
                                       Nginx Pod (React SPA)
```

## 3. AWS Service Rationale

| Service | Why It Exists | Cost/Month |
|---------|--------------|-----------|
| VPC | Network isolation from other workloads | Free |
| Public Subnets | ALB + NAT Gateways must be publicly routable | Free |
| Private Subnets | EKS nodes + RDS never internet-facing | Free |
| Internet Gateway | Single internet egress/ingress for public tier | Free |
| NAT Gateway ×2 | Nodes pull ECR images, call AWS APIs, get patches | ~$64 |
| EKS Control Plane | AWS manages etcd, API server, scheduler | ~$73 |
| EC2 t3.medium ×2 | 2 vCPU/4GB nodes, EKS-optimised AMI | ~$60 |
| RDS db.t3.medium | Managed PostgreSQL, Multi-AZ standby | ~$100 |
| ALB | Layer-7 routing, TLS termination, health checks | ~$22 |
| ECR | Private image registry (no NAT cost for same-region pulls) | ~$5 |
| ACM | Auto-renewed TLS certificates | Free |
| Route53 | DNS hosted zone + health-check routing | ~$1 |
| CloudWatch | Log retention 30d infra / 90d app, metrics, alarms | ~$20 |
| **Total** | | **~$345–400/month** |

## 4. Scalability

| Users | Backend Pods | Frontend Pods | Nodes | Scaling Trigger |
|-------|-------------|---------------|-------|----------------|
| 100 | 2 | 2 | 2 | Baseline |
| 1,000 | 4-6 | 3-4 | 2-3 | HPA CPU >60% |
| 10,000 | 10 | 6 | 5-6 | HPA max + Cluster Autoscaler |
| 50,000+ | Upgrade instance type, enable SPOT | | | Manual capacity plan |

## 5. High Availability

| Failure | Detection | Recovery | RTO |
|---------|-----------|----------|-----|
| Pod crash | kubelet (instant) | ReplicaSet replacement | 10-30s |
| Node failure | Node controller (40s) | Pods rescheduled | 1-2 min |
| AZ failure | ALB health checks | Stop routing to failed AZ | <30s |
| RDS primary | RDS monitoring | Multi-AZ auto-failover | 60-120s |
| OOMKill | kubelet (instant) | Exponential backoff restart | Seconds |

## 6. Security Layers

```
Internet → ALB SG (:80/:443 only) → Node SG (NodePort from ALB only)
→ NetworkPolicy (pod whitelist) → Pod Security Context (non-root, readOnly)
→ IRSA (minimum IAM per pod) → RDS SG (port 5432 from Node SG only)
→ RDS encryption (AES-256 at rest, TLS in transit)
```

## 7. Terraform First-Time Setup

```bash
# Create state backend (one-time, before terraform init)
aws s3 mb s3://claimx-terraform-state-prod --region ap-south-1
aws s3api put-bucket-versioning \
  --bucket claimx-terraform-state-prod \
  --versioning-configuration Status=Enabled
aws dynamodb create-table \
  --table-name claimx-terraform-locks \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region ap-south-1

# Set sensitive vars (never in tfvars file)
export TF_VAR_db_password="$(openssl rand -base64 32)"
export TF_VAR_app_secret_key="$(openssl rand -hex 32)"
export TF_VAR_admin_password="ClaimXAdmin2024!"

# Deploy infrastructure
cd terraform/
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your domain, region, etc.
terraform init
terraform plan -out=tfplan
terraform apply tfplan

# Bootstrap cluster tools + deploy app
export CLUSTER_NAME=$(terraform output -raw eks_cluster_name)
export AWS_ACCOUNT_ID=$(terraform output -raw aws_account_id)
aws eks update-kubeconfig --region ap-south-1 --name $CLUSTER_NAME
cd ../kubernetes/scripts/
./bootstrap-cluster.sh
./deploy.sh all latest
```

## 8. Deployment Strategy

### Zero-Downtime Rolling Update (Default)
```
maxSurge: 1, maxUnavailable: 0
New pod passes readinessProbe → old pod terminated
Rollback: kubectl rollout undo deployment/claimx-backend
```

### Blue-Green (Manual)
```
Deploy green alongside blue → switch Service selector → delete blue
Instant rollback: switch selector back to blue
```

### Canary
```
1 canary + 3 stable = 25% canary traffic
Monitor error rate in CloudWatch → promote or rollback
```

## 9. Phase 3 Integrations

| Tool | Purpose |
|------|---------|
| Jenkins | CI/CD — runs tests, calls deploy.sh |
| Prometheus + Grafana | Metrics dashboards, alerting |
| ELK Stack | Log aggregation (Fluent Bit → Elasticsearch → Kibana) |
| HashiCorp Vault | Replace K8s Secrets with dynamic secret injection |
| Velero | Kubernetes backup + PVC snapshot to S3 |
| Cert-Manager | Auto-provision Let's Encrypt TLS in Ingress |
| Karpenter | Replace Cluster Autoscaler (3x faster node provisioning) |
| AWS WAF | Attach to ALB — block OWASP Top 10, rate-limit API |
