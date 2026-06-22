# 🛡️ ClaimX — Digital Insurance Claims Automation Platform

<div align="center">

![ClaimX](https://img.shields.io/badge/ClaimX-Insurance%20Claims%20Platform-blue?style=for-the-badge)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker)
![Jenkins](https://img.shields.io/badge/Jenkins-CI/CD-D24939?style=flat-square&logo=jenkins)
![Kubernetes](https://img.shields.io/badge/Kubernetes-EKS-326CE5?style=flat-square&logo=kubernetes)
![Terraform](https://img.shields.io/badge/Terraform-IaC-7B42BC?style=flat-square&logo=terraform)

**A full-stack DevSecOps insurance claims management system with automated fraud detection, CI/CD pipeline, container security, infrastructure as code, and comprehensive monitoring.**

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [DevSecOps Pipeline](#-devsecops-pipeline)
- [Security Features](#-security-features)
- [Monitoring & Logging](#-monitoring--logging)
- [Infrastructure as Code](#-infrastructure-as-code)
- [API Documentation](#-api-documentation)
- [Screenshots](#-screenshots)

---

## 🔍 Overview

ClaimX is a production-grade insurance claims automation platform designed with DevSecOps principles. The system handles the complete lifecycle of insurance claims — from submission by customers to review, fraud analysis, approval, and settlement by claims officers and administrators.

### Key Highlights

- 🏗️ **Full-Stack Application** — React 18 frontend + FastAPI backend + PostgreSQL database
- 🔒 **DevSecOps Integration** — Security baked into every stage of the CI/CD pipeline
- 🤖 **Automated Fraud Detection** — Rule-based engine analyzing claim patterns, account age, and anomalies
- 📊 **Real-time Monitoring** — Prometheus metrics collection + Grafana dashboards
- 📝 **Centralized Logging** — ELK Stack (Elasticsearch + Kibana) for log management
- 🔐 **Secrets Management** — HashiCorp Vault for secure credential storage
- ☁️ **Cloud Infrastructure** — Terraform-managed AWS resources (EC2, EKS, ECR, S3, Route53)
- 🐳 **Container Security** — Trivy vulnerability scanning for Docker images
- 🔑 **RBAC** — Role-Based Access Control (Customer, Claims Officer, Admin)

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        USERS & ACCESS LAYER                      │
│           Customer        Claims Officer         Admin           │
└──────────────────────┬───────────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────────────────┐
│                     NGINX REVERSE PROXY                          │
│            SSL Termination · Rate Limiting · Headers             │
└──────────────────────┬───────────────────────────────────────────┘
                       │
         ┌─────────────┼─────────────┐
         ▼             ▼             ▼
┌──────────────┐ ┌───────────┐ ┌──────────────┐
│  React 18    │ │  FastAPI   │ │ PostgreSQL 16│
│  Frontend    │→│  Backend   │→│  Database    │
│  Port 3000   │ │  Port 8000 │ │  Port 5432   │
│  Vite Build  │ │  JWT Auth  │ │  8 Tables    │
└──────────────┘ └───────────┘ └──────────────┘
                       │
         ┌─────────────┼─────────────┐
         ▼             ▼             ▼
┌──────────────┐ ┌───────────┐ ┌──────────────┐
│ Prometheus   │ │  Grafana   │ │  Vault       │
│  Metrics     │ │ Dashboards │ │  Secrets     │
│  Port 9090   │ │  Port 3100 │ │  Port 8200   │
└──────────────┘ └───────────┘ └──────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      CI/CD PIPELINE (Jenkins)                    │
│  Checkout → Gitleaks → Lint → Test → Docker Build → Trivy →     │
│  Push ECR → Deploy EKS → Integration Tests → Smoke Tests        │
└──────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

### Application

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18, Vite, Framer Motion | SPA with smooth animations |
| **Backend** | FastAPI, Python 3.12, SQLAlchemy | REST API with async support |
| **Database** | PostgreSQL 16 (Alpine) | Persistent data storage |
| **Auth** | JWT (Access + Refresh tokens) | Stateless authentication |
| **File Storage** | AWS S3 | Document uploads & storage |

### DevOps & Infrastructure

| Tool | Purpose |
|------|---------|
| **Docker & Docker Compose** | Containerization & local orchestration |
| **Jenkins** | CI/CD pipeline automation (15+ stages) |
| **Terraform** | Infrastructure as Code for AWS |
| **Kubernetes (EKS)** | Container orchestration in production |
| **AWS ECR** | Docker image registry |
| **Nginx** | Reverse proxy, SSL termination, rate limiting |

### Security (DevSecOps)

| Tool | Purpose |
|------|---------|
| **Gitleaks** | Secret detection in source code |
| **Trivy** | Container image vulnerability scanning |
| **Bandit** | Python SAST (Static Application Security Testing) |
| **HashiCorp Vault** | Secrets management & rotation |
| **RBAC** | Role-based access control (3 roles) |

### Monitoring & Logging

| Tool | Purpose |
|------|---------|
| **Prometheus** | Metrics collection & alerting rules |
| **Grafana** | Visualization dashboards |
| **Elasticsearch** | Log storage & indexing |
| **Kibana** | Log visualization & analysis |

---

## 📁 Project Structure

```
claimx/
├── frontend/               # React 18 SPA
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Page components (auth, admin, officer, customer)
│   │   ├── context/        # Auth context & state management
│   │   ├── hooks/          # Custom React hooks
│   │   ├── services/       # API service layer
│   │   └── utils/          # Helpers & animations
│   ├── Dockerfile          # Multi-stage production build
│   └── vite.config.js      # Vite configuration with API proxy
│
├── backend/                # FastAPI REST API
│   ├── app/
│   │   ├── api/v1/         # API route handlers
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Business logic (claims, fraud, auth)
│   │   └── core/           # Config, security, database
│   ├── Dockerfile          # Python production image
│   └── requirements.txt    # Python dependencies
│
├── jenkins/                # CI/CD Pipeline
│   ├── Jenkinsfile         # 15-stage pipeline definition (808 lines)
│   └── scripts/            # Pipeline helper scripts
│
├── terraform/              # Infrastructure as Code
│   ├── main.tf             # AWS resource definitions
│   ├── variables.tf        # Configurable parameters
│   └── outputs.tf          # Infrastructure outputs
│
├── kubernetes/             # K8s Manifests
│   ├── deployment.yaml     # Pod specifications
│   ├── service.yaml        # Service networking
│   └── ingress.yaml        # Ingress routing rules
│
├── monitoring/             # Prometheus + Grafana
│   ├── prometheus/         # Prometheus config & alert rules
│   └── grafana/            # Dashboard provisioning
│
├── logging/                # ELK Stack
│   └── elasticsearch/      # Elasticsearch configuration
│
├── vault/                  # HashiCorp Vault
│   └── config/             # Vault policies & configuration
│
├── nginx/                  # Reverse Proxy
│   └── nginx.conf          # Nginx configuration
│
├── devsecops/              # Security configs
│   ├── gitleaks/           # Gitleaks rules
│   └── trivy/              # Trivy scan policies
│
├── backup/                 # Backup strategies
├── disaster-recovery/      # DR plans
├── docs/                   # Documentation & diagrams
│
├── docker-compose.yml          # Core services
├── docker-compose.monitoring.yml  # Prometheus + Grafana
├── docker-compose.elk.yml      # Elasticsearch + Kibana
└── .gitignore
```

---

## 🚀 Getting Started

### Prerequisites

- Docker Desktop (4GB+ RAM recommended)
- Node.js 18+ (for local frontend development)
- Python 3.12+ (for local backend development)
- Git

### Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/namansethi/claimx.git
cd claimx

# 2. Start core services (Backend + PostgreSQL + Nginx)
docker compose up -d

# 3. Start frontend development server
cd frontend && npm install && npm run dev

# 4. Access the application
# Frontend:  http://localhost:3000
# Backend:   http://localhost:8000/docs
```

### Start Monitoring Stack

```bash
# Prometheus + Grafana
docker compose -f docker-compose.monitoring.yml up -d

# Access:
# Prometheus: http://localhost:9090
# Grafana:    http://localhost:3100 (admin/admin)
```

### Start ELK Stack (8GB+ RAM required)

```bash
docker compose -f docker-compose.elk.yml up -d

# Access:
# Elasticsearch: http://localhost:9200
# Kibana:        http://localhost:5601
```

### Default Credentials

| Service | Login | Password |
|---------|-------|----------|
| **ClaimX Admin** | admin@claimx.com | Admin@ClaimX2024! |
| **Grafana** | admin | admin |
| **Vault** | Token | claimx-root-token |
| **Jenkins** | admin | (auto-generated) |

---

## 🔄 DevSecOps Pipeline

The Jenkins pipeline (`jenkins/Jenkinsfile`) implements a comprehensive 15-stage CI/CD workflow:

```
┌─────────────┐   ┌──────────────────────┐   ┌─────────────────┐
│  CHECKOUT   │──▶│  SECURITY PRE-CHECKS │──▶│  BUILD & TEST   │
│  Clone repo │   │  • Gitleaks secrets   │   │  • Ruff lint     │
│             │   │  • Python audit       │   │  • Bandit SAST   │
│             │   │  • Node audit         │   │  • Pytest        │
│             │   │                       │   │  • ESLint        │
└─────────────┘   └──────────────────────┘   └─────────────────┘
                                                      │
┌──────────────────────────────────────────────────────┘
│
▼
┌─────────────────┐   ┌──────────────────┐   ┌────────────────┐
│  DOCKER BUILD   │──▶│  SECURITY SCAN   │──▶│  PUSH TO ECR   │
│  • Backend img  │   │  • Trivy backend │   │  AWS ECR push  │
│  • Frontend img │   │  • Trivy frontend│   │                │
│                 │   │  • K8s manifests │   │                │
└─────────────────┘   └──────────────────┘   └────────────────┘
                                                      │
┌──────────────────────────────────────────────────────┘
│
▼
┌──────────────────┐   ┌──────────────────┐   ┌────────────────┐
│ DEPLOY STAGING   │──▶│ INTEGRATION TESTS│──▶│ PROD APPROVAL  │
│ K8s staging env  │   │ API health check │   │ Manual gate    │
└──────────────────┘   └──────────────────┘   └────────────────┘
                                                      │
┌──────────────────────────────────────────────────────┘
│
▼
┌──────────────────┐   ┌──────────────────┐
│ DEPLOY PRODUCTION│──▶│  SMOKE TESTS     │
│ K8s production   │   │ Final validation │
└──────────────────┘   └──────────────────┘
```

---

## 🔒 Security Features

### Application Security
- **JWT Authentication** — Access + Refresh token flow with automatic rotation
- **RBAC** — Three roles (Customer, Claims Officer, Admin) with granular permissions
- **Input Validation** — Pydantic schemas for all API inputs
- **CORS** — Configured cross-origin resource sharing
- **Rate Limiting** — Nginx-level request throttling

### Pipeline Security
- **Gitleaks** — Scans every commit for leaked secrets (API keys, passwords, tokens)
- **Trivy** — Scans Docker images for CVEs (CRITICAL & HIGH severity blocking)
- **Bandit** — Python static analysis for security vulnerabilities
- **Dependency Audit** — npm audit + pip audit on every build

### Infrastructure Security
- **HashiCorp Vault** — Centralized secrets management with dynamic credentials
- **AWS Security Groups** — Firewall rules restricting access to required ports only
- **IAM Roles** — Least-privilege access to AWS services
- **SSL/TLS** — Nginx handles SSL termination with security headers

---

## 📊 Monitoring & Logging

### Prometheus + Grafana
- **Metrics Collection** — Application health, request latency, error rates
- **Custom Dashboards** — Pre-provisioned Grafana dashboards
- **Alert Rules** — Configurable alerts for service degradation
- **Targets** — Backend API, Docker Engine, PostgreSQL

### ELK Stack
- **Elasticsearch** — Centralized log storage and indexing
- **Kibana** — Log visualization, search, and analysis
- **Application Logs** — Structured JSON logging from FastAPI

---

## ☁️ Infrastructure as Code

### Terraform (AWS)

```bash
cd terraform
terraform init
terraform plan
terraform apply
```

**Provisioned Resources:**
- **EC2 Instance** — Ubuntu 22.04 application server
- **EKS Cluster** — Managed Kubernetes for container orchestration
- **ECR Registry** — Private Docker image repository
- **S3 Buckets** — Document storage + backup
- **RDS** — Managed PostgreSQL (production)
- **Route 53** — DNS management
- **CloudWatch** — AWS-native monitoring & alarms
- **Security Groups** — Network firewall rules
- **IAM Roles** — Service-level permissions

---

## 📖 API Documentation

The FastAPI backend auto-generates interactive API documentation:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`

### Key API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | Login & get JWT tokens |
| GET | `/api/v1/claims` | List claims (filtered by role) |
| POST | `/api/v1/claims` | Submit new claim |
| PUT | `/api/v1/claims/{id}/status` | Update claim status |
| POST | `/api/v1/claims/{id}/approve` | Approve claim with amount |
| POST | `/api/v1/claims/{id}/reject` | Reject claim with reason |
| POST | `/api/v1/documents/{claim_id}/upload` | Upload supporting document |
| GET | `/api/v1/admin/dashboard` | Admin dashboard statistics |

---

## 📸 Screenshots

### Customer Dashboard
- Submit and track insurance claims
- Upload supporting documents
- View claim status and settlement details

### Officer Dashboard
- Claims queue with status filters
- Review workflow (Start Review → Verify Documents → Fraud Analysis)
- Approve or reject claims with detailed fraud analysis

### Admin Dashboard
- Overview statistics (total claims, amounts, approval rates)
- Manage users and officers
- Settle approved claims with full summary review

### DevOps Services
- **Jenkins** — CI/CD pipeline with 15 stages
- **Grafana** — Real-time monitoring dashboards
- **Prometheus** — Metrics and alert management
- **Vault** — Secrets management interface

---

## 👤 Author

**Naman Sethi**

---

## 📄 License

This project is developed as part of a DevOps engineering course project.
