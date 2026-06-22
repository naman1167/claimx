# ClaimX — Full Project Context for AI Assistants

> **IMPORTANT: Read this file FIRST. Then read the other files in this directory for deep context.**

## What Is This Project?

**ClaimX** is a Digital Insurance Claims Automation Platform built as a university project (B.Tech CSE, DevOps Semester IV, ITM Skills University, Case Study 37).

It's a **full-stack web app** + **complete DevOps infrastructure** that allows:
- **Customers** to submit, track, and manage insurance claims
- **Claims Officers** to review, verify, approve/reject claims through a multi-step workflow
- **Admins** to monitor platform health, manage users, create officers

## Project Location

```
/Users/namansethi/Desktop/Projects/Devops/claimx/
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Tailwind CSS + Framer Motion |
| Backend | Python 3.12 + FastAPI (async) |
| Database | PostgreSQL 16 (Alpine) |
| Auth | JWT (access + refresh tokens), Bcrypt |
| Containerization | Docker + Docker Compose |
| IaC | Terraform (AWS: VPC, EKS, ECR, IAM, SGs) |
| Orchestration | Kubernetes (EKS) |
| CI/CD | Jenkins (Jenkinsfile + shared library) |
| Monitoring | Prometheus + Grafana (3 dashboards) + AlertManager |
| Logging | ELK Stack (Elasticsearch + Logstash + Kibana + Filebeat) |
| Secrets | HashiCorp Vault |
| Backup | pg_dump + AES-256 encryption + S3 |
| DR | Pilot Light strategy (Mumbai → Singapore) |
| Security | Trivy, Gitleaks, Network Policies, RBAC |

## How to Run

```bash
cd /Users/namansethi/Desktop/Projects/Devops/claimx
docker compose up --build -d
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# Swagger Docs: http://localhost:8000/docs
```

For local frontend development (hot reload):
```bash
cd frontend && npm run dev
# Runs on http://localhost:3001 (port 3000 taken by docker)
```

## Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@claimx.com` | `Admin@ClaimX2024!` |
| Customer | Register at `/register` | Choose "Customer" role |
| Officer | Register at `/register` | Choose "Claims Officer" role |

Admin is auto-created on backend startup via `bootstrap_roles_and_admin()` in `backend/app/main.py`.

## 3 Roles

| Role | Enum Value | Capabilities |
|------|-----------|-------------|
| Customer | `CUSTOMER` | Submit claims, track claims, upload documents, view own claims |
| Claims Officer | `CLAIMS_OFFICER` | View all claims, review workflow (Start Review → Verify Docs → Fraud Analysis → Approve/Reject), add internal notes |
| Admin | `ADMIN` | Everything officer can do + manage users + create officers + platform stats + activity feed |

## Claims Workflow

```
SUBMITTED → UNDER_REVIEW → DOCUMENT_VERIFICATION → FRAUD_ANALYSIS → APPROVED/REJECTED
```

Each status transition is done by Officer/Admin from the ClaimDetail page with a multi-step review workflow UI.

## Project Root Structure

```
claimx/
├── backend/            # FastAPI Python backend
├── frontend/           # React + Vite SPA
├── nginx/              # Reverse proxy (Dockerfile, nginx.conf, error pages)
├── terraform/          # AWS IaC (5 modules)
├── kubernetes/         # K8s manifests (10 base + autoscaling + scripts)
├── jenkins/            # CI/CD (Jenkinsfile 36KB + shared library)
├── monitoring/         # Prometheus + Grafana + AlertManager
├── logging/            # ELK Stack
├── vault/              # HashiCorp Vault
├── backup/             # Backup/restore scripts + S3 + scheduling
├── disaster-recovery/  # 6 runbooks + recovery procedures + architecture
├── devsecops/          # Trivy, Gitleaks, security policies
├── postgres/           # DB init scripts
├── docs/               # 13 documentation files + architecture reports
├── docker-compose.yml  # Local orchestration (3 services)
└── README.md
```

## Other Files in This ai/ Directory

| File | What It Contains |
|------|-----------------|
| `02-BACKEND.md` | Complete backend details: models, schemas, services, API endpoints, auth flow, fraud detection |
| `03-FRONTEND.md` | Complete frontend details: pages, components, routing, state management, API client, styling |
| `04-DEVOPS.md` | All DevOps infrastructure: Docker, Terraform, K8s, Jenkins, Monitoring, Logging, Vault, Backup, DR |
| `05-KNOWN-ISSUES.md` | Current bugs, gotchas, routing quirks, things to watch out for |
