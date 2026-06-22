# ClaimX — Known Issues, Gotchas & Current State

## Current State (as of June 21, 2026)

The project is **functionally complete** with all 10 deliverables present. The frontend and backend work locally. DevOps infrastructure configs are written but not deployed to AWS (this is a university project).

---

## Known Issues & Gotchas

### 1. Routing Quirk — Role-Aware Claim Paths

**Problem:** OfficerDashboard.jsx is reused by both Officer and Admin routes. The "View" links must use role-aware paths:
- Officer: `/officer/claims/:id`
- Admin: `/admin/claims/:id`

**Fix applied:** `getClaimPath(claimId, isAdmin())` helper function in OfficerDashboard.jsx generates the correct path.

**If broken again:** Check that `isAdmin` is destructured from `useAuth()` and that `getClaimPath` is defined at the top of OfficerDashboard.jsx.

### 2. Settings Route Duplicate

The `/settings` route appears under ALL 3 role groups (Customer, Officer, Admin). This works because React Router matches the first matching parent wrapper. But if there's a routing issue with settings, this is why.

### 3. Registration Role Selection

Registration was originally hardcoded to CUSTOMER only. It was updated to support role selection (CUSTOMER or CLAIMS_OFFICER). ADMIN cannot be self-registered — only the bootstrap admin exists.

**Backend change:** `backend/app/schemas/auth.py` — `RegisterRequest` has a `role` field (optional, defaults to "CUSTOMER").
**Backend change:** `backend/app/services/auth_service.py` — Uses the provided role when creating user.
**Frontend change:** `frontend/src/pages/auth/Register.jsx` — Multi-step form: Step 1 = role selection, Step 2 = details.

### 4. ClaimDetail.jsx is COMPLEX

This is the most complex page in the app. It handles:
- Customer view (read-only claim info)
- Officer view (interactive review workflow with 4 steps)
- Admin view (same as officer)
- Terminal states (APPROVED/REJECTED banners)
- Approve modal (settlement amount input)
- Reject modal (reason textarea)

**If the review workflow isn't working:** Check that the `WORKFLOW_STEPS` array and status checks match the backend's expected status strings exactly: `SUBMITTED`, `UNDER_REVIEW`, `DOCUMENT_VERIFICATION`, `FRAUD_ANALYSIS`, `APPROVED`, `REJECTED`.

### 5. Empty Directories

These directories exist but are empty or near-empty:
- `disaster-recovery/recovery-procedures/` — Was flagged, may need content
- `nginx/` — Has Dockerfile and config but no active docker-compose integration (standalone)

### 6. Fraud Detection is Rule-Based

The problem statement says "AI-driven fraud detection" but the implementation is **rule-based** (6 hardcoded rules). This is acceptable for a DevOps course. The code has a comment: "Replace `_run_rules()` with an ML call to upgrade to AI fraud detection."

### 7. Frontend Dev Server Port

When running `cd frontend && npm run dev`, it starts on **port 3001** (defined in vite.config.js). The Vite proxy forwards `/api` to `http://localhost:8000`. So to develop frontend locally, the backend must also be running (either via Docker or directly).

### 8. Admin Bootstrap

The admin user is auto-created on every backend startup if it doesn't exist. Credentials:
- Email: `admin@claimx.com`
- Password: `Admin@ClaimX2024!`

This is done in `backend/app/main.py` → `bootstrap_roles_and_admin()`.

### 9. Token Storage

Tokens are stored in `localStorage` (not httpOnly cookies). This is a known security tradeoff for simplicity. The keys are:
- `access_token` — JWT, 30-minute expiry
- `refresh_token` — 7-day expiry
- `user` — JSON stringified user object

### 10. OfficerDashboard "Advance" Button

The advance button in OfficerDashboard does a one-click status progression using `NEXT_STATUS` mapping:
```
SUBMITTED → UNDER_REVIEW
UNDER_REVIEW → DOCUMENT_VERIFICATION
DOCUMENT_VERIFICATION → FRAUD_ANALYSIS
FRAUD_ANALYSIS → null (no advance button, must use View → ClaimDetail for final decision)
```

At `FRAUD_ANALYSIS`, there's no advance button. The officer must click "View" and use the ClaimDetail page's Approve/Reject modals.

---

## Documentation

13 documentation files exist in `docs/`:
1. `01-PROJECT-OVERVIEW.md` — PS, deliverables, tech stack, quick start
2. `02-ARCHITECTURE.md` — System design, data flow, DB schema, API endpoints
3. `03-DOCKER-SETUP.md` — Dockerfiles, compose, commands
4. `04-TERRAFORM-IaC.md` — Modules, VPC, EKS, ECR
5. `05-KUBERNETES-DEPLOYMENT.md` — Manifests, HPA, PDB
6. `06-CI-CD-PIPELINE.md` — Jenkins stages, shared library
7. `07-MONITORING-ALERTING.md` — Prometheus, Grafana, AlertManager
8. `08-CENTRALIZED-LOGGING.md` — ELK Stack
9. `09-VAULT-SECRETS.md` — HashiCorp Vault
10. `10-BACKUP-RESTORE.md` — Backup/restore scripts
11. `11-DISASTER-RECOVERY.md` — DR strategy, runbooks
12. `12-FRAUD-DETECTION.md` — 6 rules, risk scoring
13. `13-DEVSECOPS.md` — Security practices

Plus existing: `ARCHITECTURE_PHASE1.md`, `ARCHITECTURE_PHASE2.md`, `production-readiness-checklist.md`

---

## What's NOT Done / Could Be Improved

1. **No actual AWS deployment** — Terraform/K8s configs exist but haven't been `apply`'d (university project, no AWS credits)
2. **No unit tests** — Backend has no pytest tests, frontend has no Jest tests
3. **No real ML fraud detection** — Rule-based only (OK for DevOps course)
4. **No email notifications** — Officer assignment, claim status changes don't send emails
5. **No file preview** — Documents can be uploaded but preview in-browser isn't implemented
6. **Recovery procedures directory is empty** — `disaster-recovery/recovery-procedures/` needs content
7. **No dark mode toggle** — Landing page has it styled but there's no toggle in the dashboard
8. **No pagination in frontend** — Tables show all data, no client-side pagination UI

---

## Useful Commands

```bash
# Start full stack (Docker)
cd /Users/namansethi/Desktop/Projects/Devops/claimx
docker compose up --build -d

# Frontend dev (hot reload)
cd frontend && npm run dev  # port 3001

# Backend must be running for frontend to work
# Either via Docker OR:
cd backend && uvicorn app.main:app --reload --port 8000

# View backend API docs
open http://localhost:8000/docs

# View frontend
open http://localhost:3001  # dev
open http://localhost:3000  # docker
```
