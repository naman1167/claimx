# ClaimX — System Architecture

## Deliverable #10: Architecture Reports

---

## 1. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                        INTERNET / USERS                              │
└──────────────────────────┬───────────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────────────┐
│                     NGINX REVERSE PROXY                              │
│  • SSL Termination    • Rate Limiting    • Static File Serving       │
│  • Gzip Compression   • Security Headers • Custom Error Pages        │
│  Port: 80/443                                                        │
└──────────┬──────────────────────────────────┬────────────────────────┘
           │                                  │
     /api/* requests                    /* static requests
           │                                  │
           ▼                                  ▼
┌─────────────────────┐          ┌─────────────────────────┐
│   FASTAPI BACKEND   │          │    REACT FRONTEND        │
│                     │          │                          │
│ • REST API v1       │          │ • Vite + React 18        │
│ • JWT Auth          │          │ • Tailwind CSS           │
│ • Business Logic    │          │ • Framer Motion          │
│ • Fraud Detection   │          │ • Role-based views       │
│ • File Upload       │          │ • SPA routing            │
│ Port: 8000          │          │ Port: 3000               │
└────────┬────────────┘          └──────────────────────────┘
         │
         ▼
┌─────────────────────┐
│   POSTGRESQL 16     │
│                     │
│ • Users & Roles     │
│ • Claims & History  │
│ • Documents         │
│ • Notes             │
│ • Refresh Tokens    │
│ Port: 5432          │
└─────────────────────┘
```

---

## 2. Application Architecture

### 2.1 Backend (FastAPI)

```
backend/app/
├── api/v1/
│   ├── auth.py          # POST /register, /login, /logout, /refresh, GET /me
│   ├── claims.py        # CRUD claims, status updates, approve/reject
│   ├── documents.py     # Upload, list, download documents
│   ├── notes.py         # Add/list internal notes
│   ├── users.py         # User management (admin)
│   └── admin.py         # Platform statistics & activity
│
├── models/
│   ├── user.py          # User model with role relationship
│   ├── claim.py         # Claim with status history, documents, notes
│   ├── role.py          # RoleEnum: CUSTOMER, CLAIMS_OFFICER, ADMIN
│   ├── document.py      # ClaimDocument with file metadata
│   ├── note.py          # ClaimNote (internal/customer-visible)
│   └── refresh_token.py # JWT refresh token storage
│
├── services/
│   ├── auth_service.py  # Registration, login, token management
│   ├── claim_service.py # Claim CRUD, status workflow, assignment
│   ├── fraud_service.py # Rule-based fraud detection engine
│   ├── file_service.py  # Secure file upload/download
│   ├── admin_service.py # Dashboard statistics
│   └── user_service.py  # User management operations
│
├── middleware/
│   └── auth.py          # JWT token validation, role extraction
│
├── database/
│   ├── connection.py    # Async SQLAlchemy engine & session
│   └── base.py          # Declarative base
│
└── utils/
    ├── jwt.py           # Token creation & verification
    └── password.py      # Bcrypt hashing
```

### 2.2 Frontend (React)

```
frontend/src/
├── pages/
│   ├── auth/
│   │   ├── Login.jsx        # JWT login with credentials
│   │   └── Register.jsx     # Multi-step with role selection
│   ├── customer/
│   │   ├── CustomerDashboard.jsx  # Stats + recent claims
│   │   ├── ClaimsList.jsx         # All claims table
│   │   └── SubmitClaim.jsx        # 3-step claim form
│   ├── officer/
│   │   └── OfficerDashboard.jsx   # Claims queue + status filters
│   ├── admin/
│   │   ├── AdminDashboard.jsx     # Platform analytics
│   │   ├── ManageUsers.jsx        # User management
│   │   └── ManageOfficers.jsx     # Officer management
│   ├── ClaimDetail.jsx    # Shared detail + review workflow
│   ├── Settings.jsx       # User settings
│   └── Landing.jsx        # Public landing page
│
├── components/
│   ├── layout/            # AppLayout, Sidebar, Topbar
│   └── common/            # StatusBadge, ProgressTracker, Charts
│
├── context/
│   └── AuthContext.jsx    # JWT auth state management
│
├── hooks/
│   └── useClaims.js       # Claims data fetching hooks
│
└── services/
    └── api.js             # Axios client with auto-refresh
```

---

## 3. Data Flow Diagrams

### 3.1 Claim Submission Flow

```
Customer                    Frontend                 Backend                  Database
   │                          │                        │                        │
   │ Fill claim form ────────►│                        │                        │
   │                          │ POST /api/v1/claims ──►│                        │
   │                          │                        │ Validate data          │
   │                          │                        │ Calculate priority     │
   │                          │                        │ Run fraud detection ──►│ Save claim
   │                          │                        │                        │ Save status history
   │                          │                        │◄─── Claim created ─────│
   │                          │◄─── 201 Created ───────│                        │
   │◄─── Success toast ───────│                        │                        │
   │ Redirect to claims list  │                        │                        │
```

### 3.2 Claims Review Workflow

```
Status Flow:
┌──────────┐    ┌──────────────┐    ┌───────────────────┐    ┌────────────────┐
│SUBMITTED │───►│ UNDER_REVIEW │───►│DOC_VERIFICATION   │───►│FRAUD_ANALYSIS  │
└──────────┘    └──────────────┘    └───────────────────┘    └───────┬────────┘
                                                                     │
                                                          ┌──────────┴──────────┐
                                                          │                     │
                                                          ▼                     ▼
                                                    ┌──────────┐         ┌──────────┐
                                                    │ APPROVED │         │ REJECTED │
                                                    └──────────┘         └──────────┘

Step 1: Start Review      → Officer picks up the claim
Step 2: Verify Documents  → Check uploaded documents for completeness
Step 3: Fraud Analysis    → Run fraud detection, evaluate risk score
Step 4: Final Decision    → Approve (with settlement amount) or Reject (with reason)
```

### 3.3 Authentication Flow

```
┌─────────┐                ┌─────────┐                ┌──────────┐
│ Client  │                │ Backend │                │ Database │
└────┬────┘                └────┬────┘                └────┬─────┘
     │ POST /auth/login         │                          │
     │ {email, password} ──────►│                          │
     │                          │ SELECT user WHERE email ─►│
     │                          │◄─── user record ──────────│
     │                          │ Verify bcrypt password    │
     │                          │ Generate access_token     │
     │                          │ Generate refresh_token    │
     │                          │ Store refresh in DB ─────►│
     │◄─── {access, refresh} ──│                          │
     │                          │                          │
     │ GET /claims              │                          │
     │ Authorization: Bearer ──►│                          │
     │                          │ Decode JWT               │
     │                          │ Check expiry             │
     │                          │ Extract user_id & role   │
     │◄─── 200 OK ─────────────│                          │
     │                          │                          │
     │ [Token expired]          │                          │
     │ POST /auth/refresh       │                          │
     │ {refresh_token} ────────►│                          │
     │                          │ Validate refresh token ──►│
     │◄─── New access_token ───│                          │
```

---

## 4. Database Schema (ERD)

```
┌─────────────────┐     ┌──────────────────┐     ┌────────────────────┐
│     roles        │     │     users         │     │     claims          │
├─────────────────┤     ├──────────────────┤     ├────────────────────┤
│ id (PK)         │◄───┐│ id (PK, UUID)    │◄───┐│ id (PK, UUID)      │
│ name (ENUM)     │    ││ email (UNIQUE)   │    ││ claim_number       │
│ description     │    ││ password_hash    │    ││ claim_type         │
│ created_at      │    ││ first_name       │    ││ claim_amount       │
└─────────────────┘    ││ last_name        │    ││ approved_amount    │
                       ││ phone            │    ││ description        │
    CUSTOMER           ││ role_id (FK) ────┘    ││ incident_date      │
    CLAIMS_OFFICER     ││ is_active        │    ││ status (ENUM)      │
    ADMIN              ││ created_at       │    ││ priority (ENUM)    │
                       │└──────────────────┘    ││ fraud_risk_score   │
                       │                        ││ fraud_risk_details │
                       │                        ││ customer_id (FK)───┘
                       │                        ││ officer_id (FK)────┘
                       │                        ││ created_at         │
                       │                        │└────────────────────┘
                       │                        │
┌──────────────────┐   │  ┌───────────────────┐ │  ┌────────────────────┐
│ refresh_tokens   │   │  │ claim_documents   │ │  │ claim_status_hist  │
├──────────────────┤   │  ├───────────────────┤ │  ├────────────────────┤
│ id (PK)          │   │  │ id (PK, UUID)     │ │  │ id (PK, UUID)      │
│ token (UNIQUE)   │   │  │ claim_id (FK) ────┘ │  │ claim_id (FK) ─────┘
│ user_id (FK) ────┘   │  │ original_name     │    │ from_status        │
│ expires_at       │      │ stored_name       │    │ to_status          │
│ is_revoked       │      │ file_size         │    │ reason             │
│ created_at       │      │ mime_type         │    │ changed_by (FK)    │
└──────────────────┘      │ document_type     │    │ created_at         │
                          │ created_at        │    └────────────────────┘
                          └───────────────────┘
                                                   ┌────────────────────┐
                                                   │ claim_notes        │
                                                   ├────────────────────┤
                                                   │ id (PK, UUID)      │
                                                   │ claim_id (FK)      │
                                                   │ author_id (FK)     │
                                                   │ content            │
                                                   │ note_type          │
                                                   │ is_visible_to_cust │
                                                   │ created_at         │
                                                   └────────────────────┘
```

---

## 5. API Endpoints

### Authentication (`/api/v1/auth/`)

| Method | Endpoint | Description | Auth |
|--------|---------|-------------|------|
| POST | `/register` | Register new user (Customer/Officer) | No |
| POST | `/login` | Login with email/password | No |
| POST | `/logout` | Revoke refresh token | Yes |
| POST | `/refresh` | Get new access token | No |
| GET | `/me` | Get current user profile | Yes |

### Claims (`/api/v1/claims/`)

| Method | Endpoint | Description | Roles |
|--------|---------|-------------|-------|
| POST | `/` | Submit a new claim | Customer |
| GET | `/my` | Get customer's claims | Customer |
| GET | `/` | Get all claims (filtered) | Officer, Admin |
| GET | `/{id}` | Get claim details | All |
| PUT | `/{id}/status` | Update claim status | Officer, Admin |
| PUT | `/{id}/approve` | Approve with settlement | Officer, Admin |
| PUT | `/{id}/reject` | Reject with reason | Officer, Admin |
| PUT | `/{id}/assign` | Assign to officer | Admin |

### Documents (`/api/v1/claims/{id}/documents`)

| Method | Endpoint | Description | Roles |
|--------|---------|-------------|-------|
| POST | `/` | Upload document | All |
| GET | `/` | List documents | All |
| GET | `/{doc_id}/download` | Download document | All |

### Users (`/api/v1/users/`)

| Method | Endpoint | Description | Roles |
|--------|---------|-------------|-------|
| GET | `/` | List all users | Admin |
| GET | `/officers` | List officers | Admin |
| GET | `/{id}` | Get user details | Admin |
| PUT | `/{id}` | Update user | Admin |
| POST | `/officers` | Create officer | Admin |
| DELETE | `/{id}` | Deactivate user | Admin |

### Admin (`/api/v1/admin/`)

| Method | Endpoint | Description | Roles |
|--------|---------|-------------|-------|
| GET | `/stats` | Platform statistics | Admin |
| GET | `/activity` | Recent activity feed | Admin |

---

## 6. Security Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      SECURITY LAYERS                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Layer 1: NGINX                                                  │
│  ├── Rate Limiting (10 req/sec per IP)                          │
│  ├── Security Headers (HSTS, CSP, X-Frame-Options)              │
│  ├── SSL/TLS Termination                                         │
│  └── Request Size Limits (10MB max)                              │
│                                                                  │
│  Layer 2: APPLICATION                                            │
│  ├── JWT Token Authentication (access + refresh)                 │
│  ├── Bcrypt Password Hashing (12 rounds)                         │
│  ├── Role-Based Access Control (RBAC)                            │
│  ├── Input Validation (Pydantic schemas)                         │
│  └── CORS Configuration                                         │
│                                                                  │
│  Layer 3: INFRASTRUCTURE                                         │
│  ├── HashiCorp Vault (secrets management)                        │
│  ├── K8s Network Policies (pod isolation)                        │
│  ├── Non-root Container Execution                                │
│  ├── Docker Image Scanning (Trivy)                               │
│  └── Secret Detection (Gitleaks)                                 │
│                                                                  │
│  Layer 4: DATABASE                                               │
│  ├── Encrypted Connections                                       │
│  ├── Parameterized Queries (SQLAlchemy ORM)                      │
│  ├── Encrypted Backups (AES-256)                                 │
│  └── Access restricted to backend only                           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 7. Deployment Architecture

```
┌──────────────────────────── AWS Cloud ─────────────────────────────┐
│                                                                     │
│  ┌────────────── VPC (10.0.0.0/16) ──────────────────────────────┐ │
│  │                                                                │ │
│  │  ┌──── Public Subnets ────┐  ┌──── Private Subnets ─────────┐│ │
│  │  │                        │  │                               ││ │
│  │  │  ┌──────────────────┐  │  │  ┌────── EKS Cluster ──────┐ ││ │
│  │  │  │  ALB (Ingress)   │  │  │  │                          │ ││ │
│  │  │  │  ┌─────────────┐ │  │  │  │ ┌──────┐ ┌──────┐      │ ││ │
│  │  │  │  │  Nginx IC   │─┼──┼──┼──│ │ FE   │ │ BE   │      │ ││ │
│  │  │  │  └─────────────┘ │  │  │  │ │ Pod  │ │ Pod  │      │ ││ │
│  │  │  └──────────────────┘  │  │  │ └──────┘ └──┬───┘      │ ││ │
│  │  │                        │  │  │             │           │ ││ │
│  │  │  ┌──────────────────┐  │  │  │ ┌──────────▼─────────┐ │ ││ │
│  │  │  │  NAT Gateway     │  │  │  │ │   PostgreSQL RDS   │ │ ││ │
│  │  │  └──────────────────┘  │  │  │ │   (Multi-AZ)       │ │ ││ │
│  │  │                        │  │  │ └────────────────────┘ │ ││ │
│  │  └────────────────────────┘  │  └────────────────────────┘ ││ │
│  │                              │                               ││ │
│  │                              └───────────────────────────────┘│ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                     │
│  ┌──── ECR ────┐  ┌──── S3 ─────────┐  ┌──── IAM ──────────────┐  │
│  │ claimx-be   │  │ Backups          │  │ EKS Node Role         │  │
│  │ claimx-fe   │  │ Terraform State  │  │ Service Account Roles │  │
│  └─────────────┘  └─────────────────┘  └────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## References

- [Architecture Phase 1](./ARCHITECTURE_PHASE1.md) — Detailed Phase 1 design
- [Architecture Phase 2](./ARCHITECTURE_PHASE2.md) — Detailed Phase 2 design
- [Production Readiness](./production-readiness-checklist.md) — Go-live checklist
