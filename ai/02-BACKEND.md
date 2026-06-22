# ClaimX — Backend Deep Context

## Stack
- **Python 3.12** + **FastAPI** (async)
- **SQLAlchemy** (async ORM) with **asyncpg** driver
- **PostgreSQL 16**
- **Pydantic v2** for schema validation
- **Bcrypt** for password hashing
- **PyJWT** for token creation/verification
- Runs on port **8000**

## Directory Structure

```
backend/
├── app/
│   ├── main.py              # FastAPI app, lifespan, CORS, health endpoints, bootstrap_roles_and_admin()
│   ├── config/
│   │   └── settings.py      # Pydantic BaseSettings — reads from env vars
│   │
│   ├── api/v1/
│   │   ├── router.py        # Aggregates all sub-routers under /api/v1
│   │   ├── auth.py          # POST register, login, logout, refresh | GET me
│   │   ├── claims.py        # POST create | GET my, all, by-id | PUT status, approve, reject, assign
│   │   ├── documents.py     # POST upload | GET list, download
│   │   ├── notes.py         # POST add | GET list
│   │   ├── users.py         # GET list, officers, by-id | PUT update | POST create-officer | DELETE deactivate
│   │   └── admin.py         # GET stats, activity
│   │
│   ├── models/
│   │   ├── __init__.py      # Re-exports all models
│   │   ├── user.py          # User model (id UUID, email, password_hash, first_name, last_name, phone, role_id FK, is_active, is_verified)
│   │   ├── role.py          # Role model + RoleEnum (CUSTOMER, CLAIMS_OFFICER, ADMIN)
│   │   ├── claim.py         # Claim model (id UUID, claim_number auto-gen, claim_type, claim_amount, description, incident_date, status, priority, fraud_risk_score, fraud_risk_details JSON, customer_id FK, officer_id FK)
│   │   ├── document.py      # ClaimDocument (id, claim_id, original_name, stored_name, file_size, mime_type, document_type)
│   │   ├── note.py          # ClaimNote (id, claim_id, author_id, content, note_type ENUM, is_visible_to_customer)
│   │   ├── status_history.py # ClaimStatusHistory (id, claim_id, from_status, to_status, reason, changed_by FK)
│   │   └── refresh_token.py # RefreshToken (id, token, user_id, expires_at, is_revoked)
│   │
│   ├── schemas/
│   │   ├── auth.py          # RegisterRequest (email, password, first_name, last_name, phone, role), LoginRequest, TokenResponse, RefreshTokenRequest
│   │   ├── claim.py         # ClaimCreate, ClaimResponse, ClaimUpdate, StatusUpdate
│   │   ├── user.py          # UserResponse, UserUpdate
│   │   ├── note.py          # NoteCreate, NoteResponse
│   │   └── common.py        # PaginatedResponse
│   │
│   ├── services/
│   │   ├── auth_service.py  # register (supports role selection: CUSTOMER or CLAIMS_OFFICER), login, logout, refresh, get_current_user
│   │   ├── claim_service.py # create_claim (auto-generates claim_number, calculates priority, runs fraud detection), get_claims, update_status, approve, reject, assign
│   │   ├── fraud_service.py # 6-rule fraud detection engine: high_amount(>50K,+25), new_account(<30d,+20), multiple_claims(>3in90d,+20), weekend(+10), missing_docs(+15), round_number(+10). Returns score 0-100, risk: LOW/MEDIUM/HIGH
│   │   ├── file_service.py  # Secure file upload (validates type, size), stores in /app/uploads/documents/
│   │   ├── admin_service.py # Dashboard stats (total claims, users, amounts, status breakdown), recent activity
│   │   └── user_service.py  # List users, create officer, update, deactivate
│   │
│   ├── middleware/
│   │   └── auth.py          # get_current_user dependency — extracts JWT from Authorization header, validates, returns User
│   │
│   ├── database/
│   │   ├── connection.py    # create_async_engine, AsyncSessionLocal, create_tables()
│   │   └── base.py          # DeclarativeBase
│   │
│   └── utils/
│       ├── __init__.py      # Re-exports get_logger, hash_password, verify_password
│       ├── jwt.py           # create_access_token (30min), create_refresh_token (7days), decode_token
│       ├── password.py      # hash_password (bcrypt), verify_password
│       └── logger.py        # Structured logging setup
│
├── Dockerfile               # Multi-stage: python:3.12-slim builder → runtime, non-root user (UID 1001)
├── requirements.txt
└── .dockerignore
```

## Database Connection

```
DATABASE_URL: postgresql+asyncpg://claimx_user:claimx_pass@postgres:5432/claimx_db
```

Uses async SQLAlchemy engine. Tables auto-created on startup via `create_tables()`.

## Authentication Flow

1. **Register**: POST `/api/v1/auth/register` → validates email/password/role → creates User with selected role (CUSTOMER or CLAIMS_OFFICER, ADMIN cannot be self-registered) → returns success
2. **Login**: POST `/api/v1/auth/login` → validates credentials → returns `{access_token, refresh_token, token_type, expires_in}`
3. **Authenticated requests**: `Authorization: Bearer <access_token>` header → `get_current_user` middleware extracts user
4. **Token refresh**: POST `/api/v1/auth/refresh` → validates refresh_token → returns new access_token
5. **Logout**: POST `/api/v1/auth/logout` → revokes refresh_token in DB

## Claim Number Format

Auto-generated: `CLM-YYYYMMDD-XXXXXX` where X is random alphanumeric (6 chars).

## Priority Calculation

```python
if claim_amount > 50000: priority = "HIGH"
elif claim_amount > 10000: priority = "MEDIUM"
else: priority = "LOW"
```

## Fraud Detection (6 Rules)

| Rule | Condition | Points |
|------|-----------|--------|
| High Amount | > $50,000 | +25 |
| New Account | < 30 days old | +20 |
| Multiple Claims | > 3 in 90 days | +20 |
| Weekend Incident | Sat/Sun | +10 |
| Missing Docs | 0 documents | +15 |
| Round Number | Multiple of $1,000 | +10 |

Score 0-30 = LOW, 31-60 = MEDIUM, 61-100 = HIGH

## Status Workflow

```
SUBMITTED → UNDER_REVIEW → DOCUMENT_VERIFICATION → FRAUD_ANALYSIS → APPROVED or REJECTED
```

- `updateStatus(id, status, reason)` — generic status advance
- `approve(id, approved_amount, reason)` — sets status=APPROVED + approved_amount
- `reject(id, reason)` — sets status=REJECTED + reason

## Environment Variables (backend reads from)

| Variable | Default | Used For |
|----------|---------|----------|
| `DATABASE_URL` | — | PostgreSQL connection |
| `SECRET_KEY` | — | JWT signing |
| `ADMIN_EMAIL` | `admin@claimx.com` | Bootstrap admin |
| `ADMIN_PASSWORD` | `Admin@ClaimX2024!` | Bootstrap admin |
| `ADMIN_FIRST_NAME` | `System` | Bootstrap admin |
| `ADMIN_LAST_NAME` | `Admin` | Bootstrap admin |
| `ENVIRONMENT` | `development` | App mode |
| `DEBUG` | `true` | Enables /docs |
| `ALLOWED_ORIGINS` | `["http://localhost:3000"]` | CORS |
| `UPLOAD_DIR` | `/app/uploads` | File storage |
| `MAX_FILE_SIZE_MB` | `10` | Upload limit |

## Key Behaviors

1. **On startup**: Creates tables → Creates 3 roles (CUSTOMER, CLAIMS_OFFICER, ADMIN) → Creates admin user if not exists
2. **Claim submission**: Validates → Saves → Runs fraud detection → Saves status history → Returns claim
3. **Registration**: Now supports role selection (CUSTOMER or CLAIMS_OFFICER). ADMIN cannot be self-registered (security).
4. **Relationships**: Claim has customer (User), officer (User, nullable), documents[], notes[], status_history[]
5. **Claim response** includes nested: customer info, documents, notes, status_history, fraud_risk_details
