# ClaimX — CI/CD Pipeline

## Deliverable #4: Jenkins Pipelines

---

## 1. Overview

ClaimX uses **Jenkins** for continuous integration and deployment with a comprehensive pipeline that covers building, testing, security scanning, and deploying the application.

```
┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐
│  Commit  │──►│  Build   │──►│  Test    │──►│  Scan   │──►│  Push   │──►│  Deploy  │
│  (Git)   │   │  Images  │   │  Suite   │   │ Security│   │  to ECR │   │  to EKS  │
└──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘
```

---

## 2. Pipeline Architecture

**File:** `jenkins/Jenkinsfile` (36KB)

### Pipeline Stages:

| Stage | Purpose | Tools |
|-------|---------|-------|
| **Checkout** | Clone repository | Git |
| **Build** | Build Docker images | Docker |
| **Unit Tests** | Run backend tests | pytest |
| **Lint** | Code quality checks | flake8, ESLint |
| **Security Scan** | Container vulnerability scan | Trivy |
| **Secret Detection** | Check for leaked secrets | Gitleaks |
| **Push Images** | Push to container registry | Docker, ECR |
| **Deploy to Staging** | Deploy to staging K8s | kubectl |
| **Integration Tests** | Test staging environment | pytest |
| **Deploy to Production** | Deploy to prod K8s | kubectl |
| **Verify** | Post-deploy health checks | curl |
| **Notify** | Send notifications | Slack/Email |

---

## 3. Pipeline Flow

```
┌─────────────── JENKINS PIPELINE ───────────────────────────────────────┐
│                                                                         │
│  ┌──── BUILD PHASE ────┐                                               │
│  │                      │                                               │
│  │  Checkout Source      │                                               │
│  │  Build Backend Image  │                                               │
│  │  Build Frontend Image │                                               │
│  └──────────┬───────────┘                                               │
│             │                                                           │
│  ┌──── TEST PHASE ─────┐                                               │
│  │                      │                                               │
│  │  Backend Unit Tests   │                                               │
│  │  Frontend Lint        │                                               │
│  │  Code Coverage        │                                               │
│  └──────────┬───────────┘                                               │
│             │                                                           │
│  ┌──── SECURITY PHASE ─┐                                               │
│  │                      │                                               │
│  │  Trivy Image Scan    │ ─── CRITICAL/HIGH vulns? ──► ✋ STOP         │
│  │  Gitleaks Scan       │ ─── Secrets found? ────────► ✋ STOP         │
│  │  RBAC Validation     │                                               │
│  └──────────┬───────────┘                                               │
│             │                                                           │
│  ┌──── PUBLISH PHASE ──┐                                               │
│  │                      │                                               │
│  │  Tag: git-sha + env  │                                               │
│  │  Push to ECR         │                                               │
│  └──────────┬───────────┘                                               │
│             │                                                           │
│  ┌──── DEPLOY PHASE ───┐                                               │
│  │                      │                                               │
│  │  Update K8s manifests │                                               │
│  │  kubectl apply        │                                               │
│  │  Wait for rollout     │                                               │
│  │  Health check         │                                               │
│  └──────────┬───────────┘                                               │
│             │                                                           │
│  ┌──── POST PHASE ─────┐                                               │
│  │                      │                                               │
│  │  Slack notification   │                                               │
│  │  Email report         │                                               │
│  │  Archive artifacts    │                                               │
│  └──────────────────────┘                                               │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Shared Library

**Location:** `jenkins/shared-library/vars/claimxDeploy.groovy`

The shared library provides reusable pipeline functions:

| Function | Purpose |
|----------|---------|
| `claimxDeploy.buildImage()` | Build Docker image with proper tagging |
| `claimxDeploy.pushToECR()` | Authenticate and push to ECR |
| `claimxDeploy.deployToK8s()` | Apply K8s manifests and wait for rollout |
| `claimxDeploy.runTests()` | Execute test suite with coverage |
| `claimxDeploy.securityScan()` | Run Trivy + Gitleaks scans |
| `claimxDeploy.notify()` | Send Slack/email notifications |

---

## 5. Jenkins Configuration

### Required Plugins:

| Plugin | Purpose |
|--------|---------|
| Docker Pipeline | Docker build/push |
| Kubernetes | K8s agent provisioning |
| AWS Credentials | ECR authentication |
| Slack Notification | Build notifications |
| Pipeline Utility Steps | File operations |

### Required Credentials:

| Credential ID | Type | Purpose |
|---------------|------|---------|
| `aws-credentials` | AWS | ECR access |
| `kubeconfig` | Secret file | K8s cluster access |
| `slack-webhook` | Secret text | Slack notifications |
| `vault-token` | Secret text | Vault access |

---

## 6. Environment-Specific Deployment

| Environment | Branch | Trigger | Approval |
|-------------|--------|---------|----------|
| **Development** | `develop` | Auto on push | None |
| **Staging** | `staging` | Auto on push | None |
| **Production** | `main` | Manual trigger | Required |

---

## 7. Rollback Strategy

```bash
# View deployment history
kubectl rollout history deployment/claimx-backend -n claimx

# Rollback to previous version
kubectl rollout undo deployment/claimx-backend -n claimx

# Rollback to specific revision
kubectl rollout undo deployment/claimx-backend --to-revision=3 -n claimx

# Verify rollback
kubectl rollout status deployment/claimx-backend -n claimx
```

### Automated Rollback Conditions:

| Condition | Action |
|-----------|--------|
| Health check fails after deploy | Auto rollback |
| Error rate > 5% in 5 minutes | Alert + manual decision |
| Pod crash loop | Auto rollback |

---

## 8. Pipeline Security

| Practice | Implementation |
|----------|---------------|
| ✅ No secrets in pipeline | Jenkins credentials store |
| ✅ Image scanning | Trivy before push |
| ✅ Secret scanning | Gitleaks on every commit |
| ✅ Least privilege | Pipeline-specific IAM role |
| ✅ Audit trail | Jenkins build logs retained |
| ✅ Manual approval | Production deploys require approval |
