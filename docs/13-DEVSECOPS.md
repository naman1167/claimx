# ClaimX — DevSecOps Practices

## Bonus: Security-First Development

---

## 1. Overview

ClaimX implements DevSecOps practices throughout the development lifecycle, integrating security into every stage of CI/CD.

```
┌──── DEVELOP ────┐  ┌──── BUILD ─────┐  ┌──── DEPLOY ────┐  ┌──── RUN ──────┐
│                  │  │                 │  │                 │  │                │
│ • Gitleaks       │  │ • Trivy scan    │  │ • Vault secrets │  │ • RBAC         │
│ • Pre-commit     │  │ • SBOM gen      │  │ • Network       │  │ • Network      │
│ • Code review    │  │ • Non-root      │  │   policies      │  │   policies     │
│                  │  │ • Slim images   │  │ • PDB           │  │ • Monitoring   │
│                  │  │                 │  │                 │  │ • Audit logs   │
└──────────────────┘  └─────────────────┘  └─────────────────┘  └────────────────┘
```

---

## 2. Container Security

### 2.1 Trivy Vulnerability Scanning

**Location:** `security/trivy/`

Trivy scans Docker images for known vulnerabilities (CVEs) during the CI/CD pipeline.

```bash
# Scan backend image
trivy image --severity HIGH,CRITICAL claimx-backend:latest

# Scan with exit code (fails pipeline on CRITICAL)
trivy image --exit-code 1 --severity CRITICAL claimx-backend:latest

# Generate JSON report
trivy image --format json --output trivy-report.json claimx-backend:latest
```

### Scan Results Policy:

| Severity | Action |
|----------|--------|
| 🔴 CRITICAL | ❌ Block deployment |
| 🟠 HIGH | ⚠️ Alert, review required |
| 🟡 MEDIUM | ℹ️ Log for awareness |
| 🟢 LOW | ✅ Accept |

### 2.2 Container Hardening

| Practice | Implementation |
|----------|---------------|
| Non-root user | Backend runs as `claimx` (UID 1001) |
| Read-only filesystem | `readOnlyRootFilesystem: true` in K8s |
| No privilege escalation | `allowPrivilegeEscalation: false` |
| Drop all capabilities | `drop: ["ALL"]` |
| Minimal base images | `python:3.12-slim`, `nginx:alpine` |
| No shell in production | Production images don't include bash |

### K8s Security Context:

```yaml
securityContext:
  runAsNonRoot: true
  runAsUser: 1001
  runAsGroup: 1001
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities:
    drop:
      - ALL
```

---

## 3. Secret Detection

### 3.1 Gitleaks

**Location:** `security/gitleaks/`

Gitleaks scans the entire git history for accidentally committed secrets.

```bash
# Scan current repository
gitleaks detect --source=. --report-format=json --report-path=gitleaks-report.json

# Scan in CI/CD pipeline
gitleaks detect --source=. --verbose --exit-code=1
```

### Patterns Detected:

| Pattern | Example |
|---------|---------|
| AWS Keys | `AKIAIOSFODNN7EXAMPLE` |
| Private Keys | `-----BEGIN RSA PRIVATE KEY-----` |
| Database URLs | `postgresql://user:pass@host/db` |
| JWT Secrets | `jwt_secret = "hardcoded-value"` |
| API Tokens | `Bearer eyJhbGciOiJIUzI1...` |

### Prevention:

```bash
# Install pre-commit hook
gitleaks protect --staged

# .gitleaks.toml config
[allowlist]
paths = ["*.example", "*.test"]
```

---

## 4. Network Security

### 4.1 Kubernetes Network Policies

```
┌────────────────────────────────────────────────┐
│                 CLAIMX NAMESPACE                │
│                                                 │
│  ┌─── Ingress ──┐                              │
│  │ (Port 80/443)│                              │
│  └──────┬───────┘                              │
│         │                                       │
│         ▼                                       │
│  ┌─── Frontend ──┐     ┌─── Backend ───┐       │
│  │ Allow: Ingress│────►│ Allow:         │       │
│  │ Deny: All else│     │  Frontend:8000 │       │
│  └───────────────┘     │  Ingress:8000  │       │
│                        │ Deny: All else │       │
│                        └──────┬─────────┘       │
│                               │                  │
│                               ▼                  │
│                        ┌─── Postgres ───┐       │
│                        │ Allow:          │       │
│                        │  Backend:5432   │       │
│                        │ Deny: All else  │       │
│                        └─────────────────┘       │
└──────────────────────────────────────────────────┘
```

### 4.2 Nginx Security Headers

```nginx
# Security headers (configured in nginx.conf)
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
```

---

## 5. Application Security

### 5.1 Authentication & Authorization

| Feature | Implementation |
|---------|---------------|
| Password hashing | Bcrypt (12 rounds) |
| JWT tokens | Short-lived access (30 min) + refresh tokens |
| Token refresh | Automatic via Axios interceptor |
| Token revocation | Logout invalidates refresh token |
| Role-based access | 3 roles: Customer, Officer, Admin |
| Route protection | Frontend + Backend both enforce RBAC |

### 5.2 Input Validation

| Layer | Tool | What |
|-------|------|------|
| Backend | Pydantic | Schema validation for all API inputs |
| Backend | SQLAlchemy | Parameterized queries (no SQL injection) |
| Backend | Custom validators | Password strength, name format, role |
| Frontend | React state | Client-side validation before submission |

### 5.3 Rate Limiting

```nginx
# Nginx rate limiting
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=auth:10m rate=3r/s;

location /api/ {
    limit_req zone=api burst=20 nodelay;
}

location /api/v1/auth/login {
    limit_req zone=auth burst=5 nodelay;   # Stricter for auth
}
```

---

## 6. RBAC Validation

**Location:** `security/policies/`

### Kubernetes RBAC:

```yaml
# Service account for backend pods
apiVersion: v1
kind: ServiceAccount
metadata:
  name: claimx-backend
  namespace: claimx

---
# Role with minimal permissions
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: claimx-backend-role
  namespace: claimx
rules:
  - apiGroups: [""]
    resources: ["configmaps", "secrets"]
    verbs: ["get"]
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list"]
```

---

## 7. Security Checklist

| Category | Check | Status |
|----------|-------|--------|
| **Container** | Non-root execution | ✅ |
| **Container** | Vulnerability scanning (Trivy) | ✅ |
| **Container** | Minimal base images | ✅ |
| **Container** | No hardcoded secrets | ✅ |
| **Network** | K8s Network Policies | ✅ |
| **Network** | Security headers | ✅ |
| **Network** | Rate limiting | ✅ |
| **Network** | TLS/SSL | ✅ |
| **Auth** | Bcrypt password hashing | ✅ |
| **Auth** | JWT with short TTL | ✅ |
| **Auth** | RBAC (3 roles) | ✅ |
| **Auth** | Token refresh mechanism | ✅ |
| **Data** | Input validation (Pydantic) | ✅ |
| **Data** | Parameterized queries | ✅ |
| **Data** | Encrypted backups | ✅ |
| **Secrets** | Vault integration | ✅ |
| **Secrets** | Gitleaks scanning | ✅ |
| **Infra** | K8s RBAC | ✅ |
| **Infra** | PDB for availability | ✅ |
| **Infra** | Audit logging | ✅ |
