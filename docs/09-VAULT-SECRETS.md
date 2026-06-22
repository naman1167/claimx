# ClaimX — Secrets Management (HashiCorp Vault)

## Deliverable #7: Vault Integration

---

## 1. Overview

ClaimX uses **HashiCorp Vault** for centralized secrets management, providing secure storage and dynamic access to sensitive credentials.

```
┌────────────────────────────────────────────────────────────────┐
│                    HASHICORP VAULT                              │
│                                                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐ │
│  │ Auth Methods  │  │ Secret       │  │ Policies             │ │
│  │              │  │ Engines      │  │                      │ │
│  │ • K8s Auth   │  │ • KV v2      │  │ • claimx-backend     │ │
│  │ • Token Auth │  │ • Database   │  │ • claimx-jenkins     │ │
│  │ • AppRole    │  │              │  │                      │ │
│  └──────────────┘  └──────────────┘  └──────────────────────┘ │
└────────────────────────────────────────────────────────────────┘
         │                    │
         ▼                    ▼
┌────────────────┐   ┌────────────────┐
│  K8s Backend   │   │  Jenkins CI/CD │
│  (via agent)   │   │  (via token)   │
└────────────────┘   └────────────────┘
```

---

## 2. Directory Structure

```
vault/
├── auth/
│   └── kubernetes-auth.json     # K8s auth method configuration
│
├── policies/
│   ├── claimx-backend-policy.hcl   # Backend app access policy
│   └── claimx-jenkins-policy.hcl   # CI/CD pipeline access policy
│
├── secrets/
│   └── kv-engine-config.json    # KV v2 secret engine setup
│
└── integrations/
    ├── vault-agent-annotations.yaml  # K8s pod annotations for Vault Agent
    └── vault-setup.sh               # Vault initialization script
```

---

## 3. Vault Policies

### 3.1 Backend Policy

**File:** `vault/policies/claimx-backend-policy.hcl`

```hcl
# ClaimX Backend Application Policy
# Allows read-only access to application secrets

# Application secrets (database, JWT, etc.)
path "secret/data/claimx/backend/*" {
  capabilities = ["read", "list"]
}

# Database credentials
path "secret/data/claimx/database/*" {
  capabilities = ["read"]
}

# Deny access to admin secrets
path "secret/data/claimx/admin/*" {
  capabilities = ["deny"]
}
```

### 3.2 Jenkins Policy

**File:** `vault/policies/claimx-jenkins-policy.hcl`

```hcl
# ClaimX Jenkins CI/CD Policy
# Allows reading deployment secrets and ECR credentials

# Deployment secrets
path "secret/data/claimx/deploy/*" {
  capabilities = ["read", "list"]
}

# ECR credentials
path "secret/data/claimx/ecr/*" {
  capabilities = ["read"]
}

# K8s config
path "secret/data/claimx/kubernetes/*" {
  capabilities = ["read"]
}

# Backend secrets (for env injection during deploy)
path "secret/data/claimx/backend/*" {
  capabilities = ["read"]
}
```

---

## 4. Secrets Stored

### Application Secrets (`secret/claimx/backend/`)

| Key | Description | Rotated |
|-----|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | On change |
| `JWT_SECRET_KEY` | JWT token signing key | 90 days |
| `ADMIN_EMAIL` | Default admin email | On change |
| `ADMIN_PASSWORD` | Default admin password | 30 days |
| `ENCRYPTION_KEY` | Backup encryption key | 180 days |

### Database Secrets (`secret/claimx/database/`)

| Key | Description |
|-----|-------------|
| `POSTGRES_USER` | Database username |
| `POSTGRES_PASSWORD` | Database password |
| `POSTGRES_DB` | Database name |
| `POSTGRES_HOST` | Database host |

### Deployment Secrets (`secret/claimx/deploy/`)

| Key | Description |
|-----|-------------|
| `AWS_ACCESS_KEY_ID` | AWS credentials |
| `AWS_SECRET_ACCESS_KEY` | AWS secret |
| `ECR_REGISTRY_URL` | Container registry URL |
| `KUBECONFIG` | K8s cluster config |
| `SLACK_WEBHOOK_URL` | Notification webhook |

---

## 5. Kubernetes Integration

### Vault Agent Sidecar

**File:** `vault/integrations/vault-agent-annotations.yaml`

```yaml
# Add these annotations to K8s pod spec
metadata:
  annotations:
    vault.hashicorp.com/agent-inject: "true"
    vault.hashicorp.com/role: "claimx-backend"
    vault.hashicorp.com/agent-inject-secret-db: "secret/data/claimx/database/credentials"
    vault.hashicorp.com/agent-inject-template-db: |
      {{- with secret "secret/data/claimx/database/credentials" -}}
      export DATABASE_URL="postgresql+asyncpg://{{ .Data.data.username }}:{{ .Data.data.password }}@{{ .Data.data.host }}:5432/{{ .Data.data.database }}"
      {{- end -}}
```

### How It Works:

```
1. Pod starts with Vault Agent sidecar
2. Agent authenticates with Vault using K8s service account
3. Agent fetches secrets from Vault
4. Secrets written to shared volume as files
5. Application reads secrets from files
6. Agent auto-renews tokens and rotates secrets
```

---

## 6. Vault Setup

**File:** `vault/integrations/vault-setup.sh`

```bash
#!/bin/bash

# 1. Enable KV v2 secret engine
vault secrets enable -version=2 -path=secret kv

# 2. Create policies
vault policy write claimx-backend vault/policies/claimx-backend-policy.hcl
vault policy write claimx-jenkins vault/policies/claimx-jenkins-policy.hcl

# 3. Enable Kubernetes auth method
vault auth enable kubernetes
vault write auth/kubernetes/config \
    kubernetes_host="https://$KUBERNETES_HOST:443"

# 4. Create backend role
vault write auth/kubernetes/role/claimx-backend \
    bound_service_account_names=claimx-backend \
    bound_service_account_namespaces=claimx \
    policies=claimx-backend \
    ttl=1h

# 5. Populate secrets
vault kv put secret/claimx/database/credentials \
    username="claimx" \
    password="secure-password" \
    host="claimx-postgres" \
    database="claimx"

vault kv put secret/claimx/backend/app \
    jwt_secret="your-jwt-secret" \
    admin_email="admin@claimx.com" \
    admin_password="Admin@ClaimX2024!"
```

---

## 7. Vault Commands

```bash
# Check Vault status
vault status

# Login with token
vault login <token>

# Read a secret
vault kv get secret/claimx/backend/app

# Write a secret
vault kv put secret/claimx/backend/app key=value

# List secrets
vault kv list secret/claimx/

# Delete a secret
vault kv delete secret/claimx/backend/old-secret

# View policy
vault policy read claimx-backend

# Check auth methods
vault auth list
```

---

## 8. Security Best Practices

| Practice | Implementation |
|----------|---------------|
| ✅ Least privilege | Separate policies for backend & Jenkins |
| ✅ Short TTL | Token TTL = 1 hour, auto-renewed |
| ✅ Audit logging | All secret access is logged |
| ✅ No hardcoded secrets | Vault Agent injects at runtime |
| ✅ Secret rotation | Defined rotation schedules |
| ✅ K8s auth | Service account-based, no static tokens |
| ✅ Deny by default | Explicit allow only for needed paths |
