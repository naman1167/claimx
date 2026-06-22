# ClaimX Production Readiness Checklist

> Complete all items before promoting to production.
> Owner signs off each section. Undone items block go-live.

---

## Phase 1 — Application Readiness

### Backend (FastAPI)
- [ ] JWT access tokens expire in 30 min, refresh tokens in 7 days
- [ ] Refresh tokens stored as SHA-256 hashes (not plaintext)
- [ ] All endpoints require authentication except `/auth/*` and `/health`
- [ ] RBAC roles enforced: Customer / Claims Officer / Admin
- [ ] Claim state machine enforces valid transitions only
- [ ] Fraud detection scoring integrated on every new claim
- [ ] File upload validates MIME type, limits size
- [ ] All SQL queries use ORM (no raw string interpolation)
- [ ] Async DB I/O (asyncpg) — no blocking operations on event loop
- [ ] Health check `/health` returns 200, `/health/ready` checks DB
- [ ] Startup creates admin user only if not exists (idempotent)
- [ ] bcrypt==4.0.1 pinned (passlib 1.7.4 compatibility)

**Sign-off:** _______________ Date: _______________

### Frontend (React + Vite)
- [ ] No API keys or secrets in frontend bundle (`npm run build` output checked)
- [ ] CSP headers configured in nginx.conf
- [ ] All API calls use relative `/api/` path (no hardcoded backend URLs)
- [ ] Auth token stored in memory or httpOnly cookie (not localStorage)
- [ ] 404 and error states handled gracefully
- [ ] Mobile responsive (tested at 375px, 768px, 1280px)
- [ ] Gradient light theme applied consistently

**Sign-off:** _______________ Date: _______________

---

## Phase 2 — Infrastructure Readiness

### AWS / Terraform
- [ ] Terraform remote state in S3 with DynamoDB lock (`claimx-terraform-state-prod`)
- [ ] All sensitive variables marked `sensitive = true` in variables.tf
- [ ] No hardcoded secrets in any `.tf` file
- [ ] `terraform plan` shows no unintended changes before apply
- [ ] VPC Flow Logs enabled
- [ ] S3 access logging enabled on backup bucket
- [ ] CloudTrail enabled for API call auditing
- [ ] KMS keys created for RDS, S3, EBS encryption

### EKS
- [ ] Private API endpoint only (no public K8s API)
- [ ] IRSA configured for backend pod (least-privilege AWS role)
- [ ] IMDSv2 enforced (`http_tokens=required`)
- [ ] EBS volumes encrypted with KMS
- [ ] Managed node groups with auto-update configured
- [ ] `metrics-server` installed for HPA
- [ ] `cluster-autoscaler` installed and configured

### RDS (PostgreSQL)
- [ ] Multi-AZ enabled
- [ ] Automated backups enabled (7-day retention)
- [ ] Backup window set to 01:00–02:00 UTC
- [ ] Maintenance window: Sunday 05:00–06:00 UTC
- [ ] Storage encryption enabled
- [ ] SSL/TLS required for all connections (`sslmode=require`)
- [ ] RDS Security Group allows connections from EKS nodes only (port 5432)
- [ ] `max_connections` parameter tuned for application pool size
- [ ] Performance Insights enabled

**Sign-off:** _______________ Date: _______________

---

## Phase 2 — Kubernetes Readiness

### Workloads
- [ ] All deployments have `replicas >= 2`
- [ ] `maxUnavailable: 0` in rolling update strategy (zero-downtime)
- [ ] `topologySpreadConstraints` spread pods across AZs
- [ ] Resource `requests` and `limits` set on all containers
- [ ] `startupProbe`, `livenessProbe`, `readinessProbe` configured
- [ ] `initContainer` waits for PostgreSQL before app starts

### Security
- [ ] All containers run as non-root (`runAsUser: 1001`)
- [ ] `readOnlyRootFilesystem: true`
- [ ] `allowPrivilegeEscalation: false`
- [ ] `capabilities.drop: [ALL]`
- [ ] `seccompProfile.type: RuntimeDefault`
- [ ] Pod Security Standards: `restricted` enforced on `claimx` namespace
- [ ] `automountServiceAccountToken: false` (or IRSA annotation present)
- [ ] No image `latest` tags — all images pinned by SHA or semver tag

### Networking
- [ ] `default-deny-all` NetworkPolicy applied
- [ ] Whitelist NetworkPolicies allow only required traffic flows
- [ ] Ingress nginx rate limiting: 20 RPS per IP
- [ ] Security headers present: HSTS, CSP, X-Frame-Options

### Autoscaling
- [ ] HPA configured: backend min:2 max:10, CPU 60%, memory 75%
- [ ] PodDisruptionBudget: `minAvailable: 1` for both backend and frontend
- [ ] VPA in "Off" (recommendation) mode

**Sign-off:** _______________ Date: _______________

---

## Phase 3 — Operations Readiness

### CI/CD (Jenkins)
- [ ] Jenkinsfile has all 11 stages passing on `main` branch
- [ ] Gitleaks pre-check blocking secrets in commits
- [ ] `pip-audit` blocking known vulnerable Python packages
- [ ] `npm audit` blocking critical vulnerabilities
- [ ] Bandit SAST passing (no HIGH severity findings)
- [ ] Trivy image scan passing (no CRITICAL/HIGH unfixed CVEs)
- [ ] Test coverage ≥ 70% enforced in CI
- [ ] Manual approval gate required before production deploy
- [ ] PagerDuty alert on deploy failure
- [ ] Jenkins credentials use Vault AppRole (no plaintext secrets)

### Monitoring (Prometheus + Grafana)
- [ ] Prometheus scraping backend pods successfully
- [ ] All AlertManager routes configured (critical → PagerDuty, warning → Slack)
- [ ] AlertManager inhibition rules prevent alert storms
- [ ] Grafana dashboards imported:
  - [ ] `claimx-application.json`
  - [ ] `claimx-infrastructure.json`
  - [ ] `claimx-database.json`
- [ ] Recording rules deployed (`claimx:http_requests:rate5m` etc.)
- [ ] All critical alerts have been tested (firing + resolution)
- [ ] Prometheus retention: 15 days local (CloudWatch for long-term)

### Logging (ELK Stack)
- [ ] Filebeat DaemonSet running on all nodes
- [ ] Logstash pipeline parsing both backend JSON and nginx logs
- [ ] Elasticsearch ILM policy applied (`claimx-app-*` and `claimx-nginx-*`)
- [ ] Kibana index patterns created
- [ ] Log retention: hot 7d → warm 7d → cold 30d → delete 90d
- [ ] Audit log retention: 365 days (insurance regulatory requirement)
- [ ] Dead-letter queue configured for parse failures

### Secret Management (HashiCorp Vault)
- [ ] Vault initialized, unsealed, and HA in production
- [ ] KV v2 engine enabled at `secret/`
- [ ] Database secrets engine enabled with dynamic credential rotation
- [ ] Kubernetes auth method configured with cluster CA
- [ ] `claimx-backend` policy: minimum required paths only
- [ ] `claimx-jenkins` policy: minimum required paths only
- [ ] Vault Agent Injector installed in cluster
- [ ] Vault audit logging enabled
- [ ] Static Kubernetes Secrets (`secrets.yaml`) removed from cluster
- [ ] Vault auto-unseal configured (AWS KMS)

**Sign-off:** _______________ Date: _______________

### Backup & Recovery
- [ ] Daily backup CronJob running at 02:00 UTC
- [ ] Weekly backup CronJob running Sunday 03:00 UTC
- [ ] Monthly backup CronJob running 1st of month 04:00 UTC
- [ ] Backup encryption key stored in Vault and KMS
- [ ] S3 lifecycle rules: daily (7d) → Glacier (30d), monthly → Deep Archive (90d)
- [ ] DynamoDB backup registry table created
- [ ] Restore procedure tested successfully on test database
- [ ] Backup failure alerts wired to PagerDuty
- [ ] `DailyBackupMissed` fires if backup not completed in 25 hours
- [ ] RDS automated backups: 7-day PITR window enabled

### Disaster Recovery
- [ ] All 6 runbooks written and reviewed:
  - [ ] Pod Failure
  - [ ] Node Failure
  - [ ] EKS Cluster Failure
  - [ ] Database Failure
  - [ ] AZ Failure
  - [ ] Region Failure (DR)
- [ ] RTO/RPO targets documented per scenario
- [ ] DR Terraform workspace (`dr`) prepared for ap-southeast-1
- [ ] S3 cross-region replication enabled (primary → DR bucket)
- [ ] DR runbook tested (tabletop exercise)

### DevSecOps
- [ ] Trivy config deployed, scanning all builds
- [ ] Gitleaks integrated in Jenkins pre-check and pre-commit hook
- [ ] RBAC validation script passes (`rbac-validation.sh`)
- [ ] Container hardening policy enforced (PSS restricted)
- [ ] No pods with hostNetwork/hostPID/hostIPC
- [ ] All images from trusted registry (ECR) only
- [ ] `.trivyignore` reviewed — no expired entries

**Sign-off:** _______________ Date: _______________

---

## Phase 3 — Operational Readiness

### On-Call
- [ ] PagerDuty service created with escalation policy
- [ ] On-call rotation schedule configured (at least 2 engineers)
- [ ] Slack channels created: `#claimx-alerts`, `#claimx-ops`, `#claimx-incidents`
- [ ] AlertManager → Slack webhooks tested
- [ ] AlertManager → PagerDuty API key configured
- [ ] On-call playbook reviewed by all on-call engineers
- [ ] Runbook links in PagerDuty alert descriptions

### Documentation
- [ ] Architecture diagram up to date (Phase 1 + 2 + 3)
- [ ] On-call playbook reviewed and approved
- [ ] All runbooks have been validated against actual cluster
- [ ] Environment variable reference documented
- [ ] API documentation available (FastAPI auto-generates `/docs`)

---

## Go/No-Go Criteria

**Mandatory (zero tolerance):**
- [ ] All P0/P1 alert rules have runbooks
- [ ] Backup restore tested successfully within last 30 days
- [ ] No CRITICAL unfixed CVEs in deployed images
- [ ] No secrets in git history (Gitleaks clean scan)
- [ ] Multi-AZ enabled on RDS
- [ ] At least 2 backend replicas running

**Target (aim for 100%):**
- [ ] All checklist items above complete
- [ ] Test coverage ≥ 70%
- [ ] LoadTest passed: 100 concurrent users, < 500ms p99

---

## Sign-Off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Engineering Lead | | | |
| Platform / DevOps | | | |
| QA / Testing | | | |
| Security | | | |
| Product Owner | | | |
