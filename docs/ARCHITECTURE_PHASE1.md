# ClaimX – Digital Insurance Claims Automation Platform
## Complete Architecture & Design Document

---

## 1. HIGH-LEVEL ARCHITECTURE

```
                          ┌─────────────────────────────────┐
                          │         INTERNET / CLIENTS       │
                          │  Web Browser | Mobile | Partners │
                          └──────────────┬──────────────────┘
                                         │ HTTPS
                          ┌──────────────▼──────────────────┐
                          │           NGINX                  │
                          │   Reverse Proxy / Load Balancer  │
                          │   SSL Termination / Rate Limit   │
                          └──────┬──────────────────┬────────┘
                                 │                  │
              ┌──────────────────▼──┐     ┌─────────▼──────────────────┐
              │   React Frontend    │     │    FastAPI Backend          │
              │   Port: 3000        │     │    Port: 8000               │
              │   Static SPA        │     │    REST API + JWT Auth      │
              │   Role-Based UI     │     │    Async + Pydantic         │
              └─────────────────────┘     └──────────┬─────────────────┘
                                                     │
                          ┌──────────────────────────▼──────────────────┐
                          │              PostgreSQL                      │
                          │         Port: 5432                           │
                          │    Persistent Relational Storage             │
                          │    Connection Pooling via SQLAlchemy         │
                          └─────────────────────────────────────────────┘
                                         │
                          ┌──────────────▼──────────────────┐
                          │         File Storage             │
                          │   Local Volumes (Part 1)         │
                          │   → S3/GCS Ready (Part 2)        │
                          └─────────────────────────────────┘
```

---

## 2. SYSTEM DESIGN

### Design Principles

| Principle | Implementation |
|---|---|
| Separation of Concerns | Layered architecture: API → Service → Model → DB |
| Single Responsibility | Each module owns exactly one domain |
| Dependency Injection | FastAPI DI system used throughout |
| Stateless Services | JWT auth, no server-side sessions |
| Async First | FastAPI async endpoints, asyncpg-compatible |
| Cloud-Native | 12-Factor App compliant, env-var driven config |
| Security First | RBAC, input validation, rate limiting, hashed passwords |
| Observable | Structured logging, health endpoints, metrics-ready |

### Component Responsibilities

**NGINX Layer**
- Reverse proxy routing `/api/*` to backend, `/*` to frontend
- SSL termination (TLS certs mounted via volume)
- Rate limiting at edge (future: per-IP, per-JWT)

**FastAPI Backend**
- REST API with OpenAPI/Swagger auto-docs
- JWT access + refresh token auth
- Role-Based Access Control via dependency injection
- Claim lifecycle state machine
- Fraud detection service (rule-based, AI-pluggable)
- Document upload with validation + metadata storage
- Async database I/O via SQLAlchemy async

**React Frontend**
- Single Page Application
- Role-aware routing (Customer / Officer / Admin)
- JWT stored in httpOnly-cookie equivalent (localStorage + interceptors)
- Axios-based API service layer
- Recharts for dashboard visualizations

**PostgreSQL**
- Full relational schema with FK constraints
- Soft deletes (deleted_at timestamps)
- Audit columns (created_at, updated_at) on every table
- Init SQL scripts run on first container start

---

## 3. CLAIM LIFECYCLE STATE MACHINE

```
                    ┌─────────────┐
                    │  SUBMITTED  │ ← Customer submits claim
                    └──────┬──────┘
                           │ Officer picks up
                    ┌──────▼──────┐
                    │UNDER_REVIEW │ ← Officer assigned
                    └──────┬──────┘
                           │ Documents checked
                    ┌──────▼──────────────┐
                    │ DOCUMENT_VERIFICATION│
                    └──────┬──────────────┘
                           │ Fraud engine runs
                    ┌──────▼──────┐
                    │FRAUD_ANALYSIS│
                    └──┬──────┬───┘
                       │      │
               ┌───────▼─┐  ┌─▼────────┐
               │APPROVED │  │ REJECTED │
               └───────┬─┘  └──────────┘
                       │
                ┌──────▼──────┐
                │   SETTLED   │ ← Payment processed
                └─────────────┘
```

Valid Transitions:
- SUBMITTED → UNDER_REVIEW
- UNDER_REVIEW → DOCUMENT_VERIFICATION
- DOCUMENT_VERIFICATION → FRAUD_ANALYSIS
- FRAUD_ANALYSIS → APPROVED | REJECTED
- APPROVED → SETTLED
- Any State → CANCELLED (by customer, pre-approval)

---

## 4. DATABASE DESIGN

### Entity Relationship Overview

```
roles ─────────────────────────────────────────────────────────┐
  │ 1                                                           │
  │ ∞                                                           │
users ──────────────────────────────────────────────────────── │
  │ 1 (customer)                     1 (officer)               │
  │ ∞                                ∞                         │
claims ────────────────────────────────────────────────────────┘
  │ 1            │ 1              │ 1
  │ ∞            │ ∞              │ ∞
claim_documents  claim_notes  claim_status_history
```

### Table Definitions

#### roles
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| name | VARCHAR(50) | UNIQUE NOT NULL |
| description | TEXT | |
| created_at | TIMESTAMP | NOT NULL DEFAULT NOW() |

Role values: CUSTOMER, CLAIMS_OFFICER, ADMIN

#### users
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| role_id | UUID | FK → roles.id NOT NULL |
| email | VARCHAR(255) | UNIQUE NOT NULL |
| password_hash | VARCHAR(255) | NOT NULL |
| first_name | VARCHAR(100) | NOT NULL |
| last_name | VARCHAR(100) | NOT NULL |
| phone | VARCHAR(20) | |
| date_of_birth | DATE | |
| address | TEXT | |
| national_id | VARCHAR(50) | |
| is_active | BOOLEAN | DEFAULT TRUE |
| is_verified | BOOLEAN | DEFAULT FALSE |
| created_at | TIMESTAMP | DEFAULT NOW() |
| updated_at | TIMESTAMP | DEFAULT NOW() |
| deleted_at | TIMESTAMP | SOFT DELETE |

#### claims
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| claim_number | VARCHAR(20) | UNIQUE NOT NULL (CLM-YYYYMMDD-XXXX) |
| customer_id | UUID | FK → users.id NOT NULL |
| assigned_officer_id | UUID | FK → users.id NULLABLE |
| claim_type | VARCHAR(100) | NOT NULL |
| description | TEXT | NOT NULL |
| incident_date | DATE | NOT NULL |
| claim_amount | DECIMAL(15,2) | NOT NULL |
| approved_amount | DECIMAL(15,2) | NULLABLE |
| status | VARCHAR(50) | NOT NULL DEFAULT 'SUBMITTED' |
| fraud_risk_score | VARCHAR(20) | DEFAULT 'UNKNOWN' |
| fraud_risk_details | JSONB | |
| priority | VARCHAR(20) | DEFAULT 'NORMAL' |
| created_at | TIMESTAMP | DEFAULT NOW() |
| updated_at | TIMESTAMP | DEFAULT NOW() |
| resolved_at | TIMESTAMP | NULLABLE |
| deleted_at | TIMESTAMP | SOFT DELETE |

#### claim_documents
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| claim_id | UUID | FK → claims.id NOT NULL |
| uploaded_by | UUID | FK → users.id NOT NULL |
| file_name | VARCHAR(255) | NOT NULL |
| original_name | VARCHAR(255) | NOT NULL |
| file_path | VARCHAR(500) | NOT NULL |
| file_size | INTEGER | NOT NULL (bytes) |
| mime_type | VARCHAR(100) | NOT NULL |
| document_type | VARCHAR(100) | |
| is_verified | BOOLEAN | DEFAULT FALSE |
| created_at | TIMESTAMP | DEFAULT NOW() |

#### claim_notes
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| claim_id | UUID | FK → claims.id NOT NULL |
| author_id | UUID | FK → users.id NOT NULL |
| note_type | VARCHAR(50) | DEFAULT 'INTERNAL' |
| content | TEXT | NOT NULL |
| is_visible_to_customer | BOOLEAN | DEFAULT FALSE |
| created_at | TIMESTAMP | DEFAULT NOW() |
| updated_at | TIMESTAMP | DEFAULT NOW() |

#### claim_status_history
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| claim_id | UUID | FK → claims.id NOT NULL |
| changed_by | UUID | FK → users.id NOT NULL |
| from_status | VARCHAR(50) | NULLABLE (NULL for initial) |
| to_status | VARCHAR(50) | NOT NULL |
| reason | TEXT | |
| created_at | TIMESTAMP | DEFAULT NOW() |

#### refresh_tokens
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK → users.id NOT NULL |
| token_hash | VARCHAR(255) | NOT NULL |
| expires_at | TIMESTAMP | NOT NULL |
| is_revoked | BOOLEAN | DEFAULT FALSE |
| created_at | TIMESTAMP | DEFAULT NOW() |

---

## 5. API DOCUMENTATION

### Auth Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | /api/v1/auth/register | Public | Register new customer |
| POST | /api/v1/auth/login | Public | Login, get JWT |
| POST | /api/v1/auth/refresh | Bearer | Refresh access token |
| POST | /api/v1/auth/logout | Bearer | Revoke refresh token |
| GET | /api/v1/auth/me | Bearer | Get current user profile |

### User Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | /api/v1/users | Admin | List all users (paginated) |
| GET | /api/v1/users/{id} | Admin/Self | Get user by ID |
| PUT | /api/v1/users/{id} | Admin/Self | Update user profile |
| DELETE | /api/v1/users/{id} | Admin | Soft delete user |
| GET | /api/v1/users/officers | Admin | List claims officers |
| POST | /api/v1/users/officers | Admin | Create claims officer account |

### Claims Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | /api/v1/claims | Customer | Submit new claim |
| GET | /api/v1/claims | Officer/Admin | List all claims (filtered/paginated) |
| GET | /api/v1/claims/my | Customer | My claims list |
| GET | /api/v1/claims/{id} | All (role-scoped) | Get claim details |
| PUT | /api/v1/claims/{id}/status | Officer/Admin | Update claim status |
| PUT | /api/v1/claims/{id}/assign | Admin/Officer | Assign officer to claim |
| PUT | /api/v1/claims/{id}/approve | Officer/Admin | Approve claim |
| PUT | /api/v1/claims/{id}/reject | Officer/Admin | Reject claim |
| GET | /api/v1/claims/{id}/history | All (role-scoped) | Status history |
| DELETE | /api/v1/claims/{id} | Admin | Soft delete claim |

### Documents Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | /api/v1/claims/{id}/documents | Customer/Officer | Upload document |
| GET | /api/v1/claims/{id}/documents | All (role-scoped) | List documents |
| GET | /api/v1/documents/{id}/download | All (role-scoped) | Download document |
| DELETE | /api/v1/documents/{id} | Admin | Delete document |

### Notes Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | /api/v1/claims/{id}/notes | Officer/Admin | Add internal note |
| GET | /api/v1/claims/{id}/notes | Officer/Admin/Customer | Get notes (filtered by visibility) |

### Admin Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | /api/v1/admin/stats | Admin | Platform statistics |
| GET | /api/v1/admin/claims/stats | Admin | Claims statistics |
| GET | /api/v1/admin/activity | Admin | Recent system activity |

### Health Endpoints

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | /health | Public | Liveness probe |
| GET | /health/ready | Public | Readiness probe |

---

## 6. FRAUD DETECTION DESIGN

### Rule Engine Architecture

The fraud detection module is designed as a pluggable service interface. In Part 1 it uses deterministic rules. In future parts, an ML model (scikit-learn, AWS SageMaker, etc.) can be swapped in without changing the API contract.

### Risk Scoring Rules

| Rule | Condition | Risk Contribution |
|---|---|---|
| High Claim Amount | > $50,000 | +40 points |
| Very High Amount | > $100,000 | +60 points |
| Recent Account | Account < 30 days old | +30 points |
| Multiple Recent Claims | >2 claims in 30 days | +35 points |
| Incident Date | Weekend/holiday | +10 points |
| Document Count | 0 documents uploaded | +25 points |
| Round Number | Amount is exact round number | +5 points |

### Risk Bands

| Score | Label | Action |
|---|---|---|
| 0–30 | LOW_RISK | Auto-approve eligible, normal queue |
| 31–60 | MEDIUM_RISK | Manual review required |
| 61–100 | HIGH_RISK | Senior officer review + escalation flag |

---

## 7. KUBERNETES READINESS NOTES (Future Part 2)

- All config via environment variables (12-Factor) → maps directly to K8s ConfigMaps/Secrets
- Stateless API pods → horizontal scaling via HPA
- Health endpoints `/health` and `/health/ready` → K8s liveness/readiness probes
- PostgreSQL → managed RDS or K8s StatefulSet with PVC
- File uploads → replace local volume with S3/GCS (env-var switchable)
- JWT secret → K8s Secret mounted as env var
- Nginx → K8s Ingress Controller (nginx-ingress)
- Docker images → push to ECR/GCR, pulled by K8s deployments
- Prometheus metrics → add `/metrics` endpoint via `prometheus-fastapi-instrumentator`
