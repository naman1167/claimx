# ClaimX — DevOps Infrastructure Context

## Overview

This project has 10 DevOps deliverables. Here's everything about each one.

---

## 1. Docker (Containerization)

### docker-compose.yml (root of project)

3 services on custom bridge network `claimx-network`:

| Service | Image | Port | Health Check | Depends On |
|---------|-------|------|-------------|------------|
| `postgres` | `postgres:16-alpine` | 5432 | `pg_isready` | — |
| `backend` | Custom (Dockerfile) | 8000 | `curl /health` | postgres (healthy) |
| `frontend` | Custom (Dockerfile) | 3000→80 | `wget /` | backend (healthy) |

Named volumes: `claimx_postgres_data`, `claimx_uploads`

### Backend Dockerfile
- Multi-stage: `python:3.12-slim` builder → runtime
- Non-root user `claimx` (UID 1001)
- Health check on `/health`
- Target: `runtime` (referenced in docker-compose `target: runtime`)

### Frontend Dockerfile
- Multi-stage: `node:20-alpine` build → `nginx:alpine` serve
- Build arg: `VITE_API_URL=/api/v1`
- Serves on port 80 (mapped to 3000 externally)

### Docker Compose Environment Variables
```
POSTGRES_DB=claimx_db
POSTGRES_USER=claimx_user
POSTGRES_PASSWORD=claimx_pass
DATABASE_URL=postgresql+asyncpg://claimx_user:claimx_pass@postgres:5432/claimx_db
SECRET_KEY=dev-secret-key-replace-in-prod-use-256-bit-random
ADMIN_EMAIL=admin@claimx.com
ADMIN_PASSWORD=Admin@ClaimX2024!
```

---

## 2. Terraform (Infrastructure as Code)

Location: `terraform/`

### Files
- `main.tf` (14KB) — Root module, calls all child modules
- `provider.tf` — AWS provider, region `ap-south-1`
- `variables.tf` — Input variables
- `outputs.tf` — Output values
- `terraform.tfvars.example` — Sample config

### 5 Modules
| Module | Path | What It Creates |
|--------|------|----------------|
| VPC | `modules/vpc/` | VPC (10.0.0.0/16), 2 public subnets, 2 private subnets, IGW, NAT, route tables |
| EKS | `modules/eks/` | EKS cluster (K8s 1.29), managed node group (t3.medium, 2-5 nodes), OIDC |
| ECR | `modules/ecr/` | 2 repos (claimx-backend, claimx-frontend), lifecycle policy (keep 10) |
| IAM | `modules/iam/` | EKS node role, service account roles |
| Security Groups | `modules/security_groups/` | ALB SG, EKS node SG, RDS SG |

Remote state: S3 + DynamoDB lock table

---

## 3. Kubernetes

Location: `kubernetes/`

### Base Manifests (kubernetes/base/) — 10 files
| File | What |
|------|------|
| `namespace.yaml` | `claimx` namespace |
| `backend-deployment.yaml` | 3 replicas, resources (250m/256Mi → 500m/512Mi), liveness/readiness probes |
| `frontend-deployment.yaml` | 2 replicas, lighter resources |
| `postgres-deployment.yaml` | 1 replica with 20Gi PVC |
| `services.yaml` | ClusterIP for all 3 |
| `ingress.yaml` | Nginx Ingress Controller, path routing, TLS |
| `configmaps.yaml` | APP_ENV, LOG_LEVEL, CORS |
| `secrets.yaml` | DB credentials, JWT secret |
| `network-policy.yaml` | Pod isolation (FE→BE only, BE→PG only) |
| `poddisruptionbudget.yaml` | minAvailable=2 for backend |

### Autoscaling (kubernetes/autoscaling/)
| File | What |
|------|------|
| `hpa.yaml` | Backend: min=3, max=10, CPU>70%, Memory>80% |

### Scripts (kubernetes/scripts/)
| File | What |
|------|------|
| `bootstrap-cluster.sh` | Initial cluster setup |
| `deploy.sh` | Deployment automation |

---

## 4. Jenkins CI/CD

Location: `jenkins/`

### Jenkinsfile (36KB)
Pipeline stages: Checkout → Build Images → Unit Tests → Lint → Security Scan (Trivy + Gitleaks) → Push to ECR → Deploy Staging → Integration Tests → Manual Approval → Deploy Production → Health Check → Notify (Slack/Email)

### Shared Library
`shared-library/vars/claimxDeploy.groovy` — reusable pipeline functions

### Scripts
Helper scripts for deployment automation

---

## 5. Monitoring (Prometheus + Grafana + AlertManager)

Location: `monitoring/`

### Prometheus
- `config/prometheus.yml` — scrape config (15s interval)
- `rules/claimx-alerts.yaml` — Alert rules (HighErrorRate, APIDown, DatabaseDown, DiskSpaceLow, HighLatency, FraudSpike)
- `rules/recording-rules.yaml` — Pre-computed metrics

### Grafana (3 dashboards)
- `dashboards/claimx-application.json` — Request rate, error rate, P95 latency, claims by status
- `dashboards/claimx-database.json` — Connections, query duration, cache hit ratio
- `dashboards/claimx-infrastructure.json` — CPU/Memory per pod, network I/O, HPA

### AlertManager
- `alertmanager/alertmanager.yml` — Routes: Critical → Slack #critical (1h repeat), Warning → Slack #alerts (4h repeat)

### Exporters
- `exporters/` — Custom metric exporters

---

## 6. Logging (ELK Stack)

Location: `logging/`

| Component | Path | Purpose |
|-----------|------|---------|
| Elasticsearch | `elasticsearch/` | Log storage, 30-day retention |
| Logstash | `logstash/pipeline/claimx.conf` | Parse JSON logs, grok, add metadata |
| Kibana | `kibana/` | Log visualization, port 5601 |
| Filebeat | `filebeat/filebeat.yml` | DaemonSet log shipper |

Flow: App stdout → Container logs → Filebeat → Logstash → Elasticsearch → Kibana

---

## 7. Vault (Secrets Management)

Location: `vault/`

| Path | What |
|------|------|
| `auth/` | Kubernetes auth method config |
| `policies/claimx-backend-policy.hcl` | Read-only access to app secrets |
| `policies/claimx-jenkins-policy.hcl` | Read deploy secrets |
| `secrets/` | KV v2 secret engine config |
| `integrations/vault-agent-annotations.yaml` | K8s pod annotations for Vault Agent sidecar |
| `integrations/vault-setup.sh` | Vault initialization script |

---

## 8. Backup & Restore

Location: `backup/`

| Path | What |
|------|------|
| `scripts/postgres-backup.sh` (8.5KB) | pg_dump → gzip → AES-256 encrypt → S3 upload |
| `scripts/postgres-restore.sh` (10KB) | S3 download → verify checksum → decrypt → pg_restore |
| `postgres/` | Postgres backup configs |
| `s3/` | S3 bucket config (versioning, SSE, cross-region replication) |
| `schedules/` | K8s CronJob (daily 2AM full, 6h incremental) |

Retention: 7 daily, 4 weekly, 3 monthly → Glacier after 90 days

---

## 9. Disaster Recovery

Location: `disaster-recovery/`

Strategy: **Pilot Light** — Primary Mumbai, DR Singapore (scaled to 0, RDS read replica)
RTO: 4 hours, RPO: 1 hour

### 6 Runbooks (disaster-recovery/runbooks/)
1. `database-failure-runbook.md`
2. `eks-failure-runbook.md`
3. `node-failure-runbook.md`
4. `pod-failure-runbook.md`
5. `az-failure-runbook.md`
6. `region-failure-runbook.md`

### Recovery Procedures (disaster-recovery/recovery-procedures/)
- NOTE: This directory may be empty — was flagged as an issue

### Architecture (disaster-recovery/architecture/)
- `dr-architecture.md` — DR architecture documentation

---

## 10. DevSecOps / Security

Location: `devsecops/` and `security/`

| Tool | Purpose |
|------|---------|
| Trivy | Container vulnerability scanning (block on CRITICAL) |
| Gitleaks | Secret detection in git history |
| K8s Network Policies | Pod isolation |
| K8s RBAC | Service account minimal permissions |
| Nginx Security Headers | HSTS, CSP, X-Frame-Options |
| Container Hardening | Non-root, read-only FS, drop ALL capabilities |

---

## Nginx Reverse Proxy

Location: `nginx/`

- `nginx.conf` — Production reverse proxy config
- `Dockerfile` — nginx:alpine
- `error-pages/` — Custom 502, 503, 429 error pages
- Rate limiting: 10 req/s API, 3 req/s auth
- Security headers: HSTS, CSP, X-Frame-Options, etc.

---

## PostgreSQL Init

Location: `postgres/init/`

Contains SQL scripts that run on first container start (mounted as `docker-entrypoint-initdb.d`).
