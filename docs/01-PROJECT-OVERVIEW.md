# ClaimX — Project Documentation

## Insurance Claims Automation Platform
**Case Study 37 | ITM Skills University | B.Tech CSE 2024-28 | DevOps Semester IV**

---

## 📋 Problem Statement

Design and build a **Digital Insurance Claims Automation Platform** that enables:
- Customers to submit, track, and manage insurance claims online
- Claims Officers to review, verify, and process claims through a structured workflow
- Administrators to monitor platform health, manage users, and oversee operations

The platform must demonstrate enterprise-grade DevOps practices including containerization, infrastructure as code, CI/CD automation, monitoring, logging, secrets management, backup procedures, and disaster recovery planning.

---

## ✅ Deliverables Checklist

| # | Deliverable | Status | Location |
|---|------------|--------|----------|
| 1 | Dockerized Services | ✅ Complete | `backend/Dockerfile`, `frontend/Dockerfile`, `nginx/Dockerfile`, `docker-compose.yml` |
| 2 | Terraform Automation | ✅ Complete | `terraform/` — VPC, EKS, ECR, IAM, Security Groups modules |
| 3 | Kubernetes Configurations | ✅ Complete | `kubernetes/` — 10 base configs + autoscaling + scripts |
| 4 | Jenkins Pipelines | ✅ Complete | `jenkins/Jenkinsfile` (36KB) + shared library |
| 5 | Monitoring Dashboards | ✅ Complete | `monitoring/` — Prometheus, Grafana (3 dashboards), AlertManager |
| 6 | Centralized Logging (ELK) | ✅ Complete | `logging/` — Elasticsearch, Logstash, Kibana, Filebeat |
| 7 | Vault Integration | ✅ Complete | `vault/` — Policies, auth methods, K8s integration |
| 8 | Backup Procedures | ✅ Complete | `backup/` — Encrypted backup/restore scripts, S3, scheduling |
| 9 | Disaster Recovery | ✅ Complete | `disaster-recovery/` — 6 runbooks, 4 recovery procedures, architecture |
| 10 | Architecture Reports | ✅ Complete | `docs/` — Phase 1 & 2 architecture, production readiness |

---

## 🛠️ Tech Stack

### Application
| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Tailwind CSS + Framer Motion |
| Backend | Python FastAPI (async) |
| Database | PostgreSQL 16 |
| Auth | JWT (access + refresh tokens) |
| API | REST API v1 (`/api/v1/`) |

### DevOps & Infrastructure
| Tool | Purpose |
|------|---------|
| Docker | Containerization (multi-stage builds) |
| Docker Compose | Local orchestration (3 services) |
| Terraform | Infrastructure as Code (AWS) |
| Kubernetes (EKS) | Container orchestration |
| Jenkins | CI/CD pipeline automation |
| Nginx | Reverse proxy, SSL termination, rate limiting |

### Observability
| Tool | Purpose |
|------|---------|
| Prometheus | Metrics collection |
| Grafana | Dashboards & visualization |
| AlertManager | Alert routing & notifications |
| Elasticsearch | Log storage & indexing |
| Logstash | Log processing pipeline |
| Kibana | Log exploration & dashboards |
| Filebeat | Log shipping agent |

### Security
| Tool | Purpose |
|------|---------|
| HashiCorp Vault | Secrets management |
| Trivy | Container vulnerability scanning |
| Gitleaks | Secret detection in code |
| Network Policies | Pod-to-pod security |

---

## 📁 Project Structure

```
claimx/
├── backend/                    # FastAPI Python backend
│   ├── app/
│   │   ├── api/v1/             # REST API endpoints
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── schemas/            # Pydantic request/response schemas
│   │   ├── services/           # Business logic (auth, claims, fraud)
│   │   ├── middleware/         # Auth middleware
│   │   ├── database/           # DB connection & base
│   │   └── utils/              # Helpers (JWT, password hashing)
│   ├── Dockerfile              # Multi-stage Python build
│   └── requirements.txt
│
├── frontend/                   # React + Vite SPA
│   ├── src/
│   │   ├── pages/              # Auth, Customer, Officer, Admin pages
│   │   ├── components/         # Reusable UI components
│   │   ├── context/            # Auth context provider
│   │   ├── hooks/              # Custom React hooks
│   │   ├── services/           # Axios API client
│   │   └── utils/              # Helpers & animations
│   ├── Dockerfile              # Node build → Nginx serve
│   └── nginx.conf              # SPA routing config
│
├── nginx/                      # Standalone reverse proxy
│   ├── nginx.conf              # Production proxy config
│   ├── Dockerfile              # Nginx Alpine image
│   └── error-pages/            # Custom 50x, 429 error pages
│
├── terraform/                  # Infrastructure as Code
│   ├── main.tf                 # Core infrastructure
│   ├── modules/                # VPC, EKS, ECR, IAM, SG
│   └── terraform.tfvars.example
│
├── kubernetes/                 # K8s manifests
│   ├── base/                   # Deployments, services, ingress, etc.
│   ├── autoscaling/            # HPA configuration
│   └── scripts/                # Bootstrap & deploy scripts
│
├── jenkins/                    # CI/CD
│   ├── Jenkinsfile             # Pipeline definition
│   ├── shared-library/         # Groovy shared libraries
│   └── scripts/                # Helper scripts
│
├── monitoring/                 # Prometheus + Grafana + AlertManager
│   ├── prometheus/             # Config & alert rules
│   ├── grafana/                # Dashboard JSON definitions
│   ├── alertmanager/           # Notification routing
│   └── exporters/              # Custom metric exporters
│
├── logging/                    # ELK Stack
│   ├── elasticsearch/          # ES configuration
│   ├── logstash/               # Pipeline & filters
│   ├── kibana/                 # Kibana configuration
│   └── filebeat/               # Log shipper config
│
├── vault/                      # HashiCorp Vault
│   ├── policies/               # HCL policy files
│   ├── auth/                   # Auth method configs
│   ├── secrets/                # Secret engine setup
│   └── integrations/           # K8s agent annotations
│
├── backup/                     # Backup & restore
│   ├── scripts/                # postgres-backup.sh, postgres-restore.sh
│   ├── s3/                     # S3 storage config
│   └── schedules/              # CronJob scheduling
│
├── disaster-recovery/          # DR documentation
│   ├── runbooks/               # 6 failure scenario runbooks
│   ├── recovery-procedures/    # 4 step-by-step procedures
│   └── architecture/           # DR architecture docs
│
├── security/                   # DevSecOps
│   ├── trivy/                  # Container scanning
│   ├── gitleaks/               # Secret detection
│   └── policies/               # Security policies
│
├── docker-compose.yml          # Local development orchestration
└── docs/                       # Project documentation
```

---

## 🚀 Quick Start

### Prerequisites
- Docker Desktop installed and running
- Git

### Run the Project

```bash
# Clone the repository
git clone https://github.com/your-repo/claimx.git
cd claimx

# Start all services (PostgreSQL + Backend + Frontend)
docker compose up --build -d

# Check all containers are running
docker compose ps

# Open the application
open http://localhost:3000
```

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@claimx.com` | `Admin@ClaimX2024!` |
| **Customer** | Register at `/register` | Choose "Customer" role |
| **Claims Officer** | Register at `/register` | Choose "Claims Officer" role |

### Stop the Project

```bash
docker compose down        # Stop containers
docker compose down -v     # Stop + remove volumes (reset DB)
```

---

## 👥 Roles & Permissions

| Feature | Customer | Claims Officer | Admin |
|---------|----------|---------------|-------|
| Submit claims | ✅ | ❌ | ❌ |
| Track own claims | ✅ | ❌ | ❌ |
| Upload documents | ✅ | ✅ | ✅ |
| View all claims | ❌ | ✅ | ✅ |
| Review claims workflow | ❌ | ✅ | ✅ |
| Approve/Reject claims | ❌ | ✅ | ✅ |
| Add internal notes | ❌ | ✅ | ✅ |
| Manage users | ❌ | ❌ | ✅ |
| Create officers | ❌ | ❌ | ✅ |
| Platform analytics | ❌ | ❌ | ✅ |

---

## 📖 Documentation Index

| # | Document | Description |
|---|---------|-------------|
| 1 | [Project Overview](./01-PROJECT-OVERVIEW.md) | This document |
| 2 | [Architecture](./02-ARCHITECTURE.md) | System design & data flow |
| 3 | [Docker Setup](./03-DOCKER-SETUP.md) | Containerization details |
| 4 | [Terraform IaC](./04-TERRAFORM-IaC.md) | Infrastructure as Code |
| 5 | [Kubernetes Deployment](./05-KUBERNETES-DEPLOYMENT.md) | K8s configurations |
| 6 | [CI/CD Pipeline](./06-CI-CD-PIPELINE.md) | Jenkins pipeline |
| 7 | [Monitoring & Alerting](./07-MONITORING-ALERTING.md) | Prometheus + Grafana |
| 8 | [Centralized Logging](./08-CENTRALIZED-LOGGING.md) | ELK Stack |
| 9 | [Secrets Management](./09-VAULT-SECRETS.md) | HashiCorp Vault |
| 10 | [Backup & Restore](./10-BACKUP-RESTORE.md) | Database backup procedures |
| 11 | [Disaster Recovery](./11-DISASTER-RECOVERY.md) | DR strategy & runbooks |
| 12 | [Fraud Detection](./12-FRAUD-DETECTION.md) | Rule-based fraud engine |
| 13 | [DevSecOps](./13-DEVSECOPS.md) | Security practices |

---

## 📞 Contact

**Student Name:** [Your Name]  
**Roll Number:** [Your Roll Number]  
**Batch:** B.Tech CSE 2024-28  
**University:** ITM Skills University  
**Course:** DevOps — Semester IV
