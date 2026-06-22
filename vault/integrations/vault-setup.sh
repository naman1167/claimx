#!/usr/bin/env bash
###############################################################################
# ClaimX — Vault Initial Configuration Script
#
# Run ONCE after Vault is installed and unsealed.
# Idempotent — safe to re-run (most vault write commands are idempotent).
#
# Prerequisites:
#   - Vault installed in EKS (via helm: hashicorp/vault)
#   - Vault initialized and unsealed
#   - VAULT_ADDR and VAULT_TOKEN env vars set
#   - kubectl configured for the cluster
#
# Usage:
#   export VAULT_ADDR="http://vault.vault.svc.cluster.local:8200"
#   export VAULT_TOKEN="<root-or-admin-token>"
#   ./vault-setup.sh
###############################################################################

set -euo pipefail

VAULT_ADDR="${VAULT_ADDR:?Set VAULT_ADDR}"
VAULT_TOKEN="${VAULT_TOKEN:?Set VAULT_TOKEN}"
CLUSTER_NAME="${CLUSTER_NAME:-claimx-production-eks}"
AWS_REGION="${AWS_REGION:-ap-south-1}"

log() { echo "[$(date '+%H:%M:%S')] $*"; }
ok()  { echo "[$(date '+%H:%M:%S')] ✓ $*"; }

export VAULT_ADDR VAULT_TOKEN

# ── 1. Enable KV v2 Secrets Engine ───────────────────────────────────────────
log "Enabling KV v2 secrets engine at path 'secret/'..."
vault secrets enable -path=secret kv-v2 2>/dev/null || log "KV v2 already enabled"
ok "KV v2 secrets engine ready"

# ── 2. Write Application Secrets ──────────────────────────────────────────────
log "Writing ClaimX production secrets..."

vault kv put secret/claimx/production/app \
    SECRET_KEY="$(openssl rand -hex 32)" \
    ACCESS_TOKEN_EXPIRE_MINUTES="30" \
    REFRESH_TOKEN_EXPIRE_DAYS="7" \
    ALGORITHM="HS256"

vault kv put secret/claimx/production/admin \
    ADMIN_EMAIL="${ADMIN_EMAIL:-admin@claimx.com}" \
    ADMIN_PASSWORD="${ADMIN_PASSWORD:?Set ADMIN_PASSWORD}" \
    ADMIN_FIRST_NAME="System" \
    ADMIN_LAST_NAME="Admin"

vault kv put secret/claimx/production/database \
    POSTGRES_HOST="${RDS_ENDPOINT:?Set RDS_ENDPOINT}" \
    POSTGRES_PORT="5432" \
    POSTGRES_DB="claimx_db" \
    POSTGRES_USER="${DB_USERNAME:?Set DB_USERNAME}" \
    POSTGRES_PASSWORD="${DB_PASSWORD:?Set DB_PASSWORD}" \
    DATABASE_URL="postgresql+asyncpg://${DB_USERNAME}:${DB_PASSWORD}@${RDS_ENDPOINT}:5432/claimx_db"

ok "Application secrets written"

# ── 3. Enable Database Secrets Engine (Dynamic Credentials) ──────────────────
log "Enabling Database secrets engine..."
vault secrets enable database 2>/dev/null || log "Database engine already enabled"

# Configure PostgreSQL connection
vault write database/config/claimx-postgres \
    plugin_name=postgresql-database-plugin \
    allowed_roles="claimx-backend-role,claimx-staging-readonly-role" \
    connection_url="postgresql://{{username}}:{{password}}@${RDS_ENDPOINT}:5432/claimx_db?sslmode=require" \
    username="${DB_USERNAME}" \
    password="${DB_PASSWORD}" \
    max_open_connections=5 \
    max_connection_lifetime="5m"

# Dynamic role for backend — short-lived credentials
vault write database/roles/claimx-backend-role \
    db_name=claimx-postgres \
    creation_statements="
        CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}';
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO \"{{name}}\";
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO \"{{name}}\";
    " \
    revocation_statements="DROP ROLE IF EXISTS \"{{name}}\";" \
    default_ttl="1h" \
    max_ttl="24h"

# Read-only role for CI integration tests
vault write database/roles/claimx-staging-readonly-role \
    db_name=claimx-postgres \
    creation_statements="
        CREATE ROLE \"{{name}}\" WITH LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}';
        GRANT SELECT ON ALL TABLES IN SCHEMA public TO \"{{name}}\";
    " \
    revocation_statements="DROP ROLE IF EXISTS \"{{name}}\";" \
    default_ttl="15m" \
    max_ttl="1h"

ok "Database secrets engine configured"

# ── 4. Enable Kubernetes Auth Method ─────────────────────────────────────────
log "Enabling Kubernetes auth method..."
vault auth enable kubernetes 2>/dev/null || log "Kubernetes auth already enabled"

# Get Kubernetes host from EKS
K8S_HOST=$(kubectl cluster-info | grep 'Kubernetes control plane' | awk '{print $NF}' | sed 's/\x1b\[[0-9;]*m//g')
K8S_CA=$(kubectl config view --raw --minify --flatten -o jsonpath='{.clusters[].cluster.certificate-authority-data}')
SA_TOKEN=$(kubectl create token vault-auth -n vault --duration=8760h 2>/dev/null || \
           kubectl get secret vault-auth-token -n vault -o jsonpath='{.data.token}' | base64 -d)

vault write auth/kubernetes/config \
    kubernetes_host="${K8S_HOST}" \
    kubernetes_ca_cert="$(echo "$K8S_CA" | base64 -d)" \
    token_reviewer_jwt="${SA_TOKEN}" \
    issuer="https://kubernetes.default.svc.cluster.local"

ok "Kubernetes auth method configured"

# ── 5. Write Vault Policies ────────────────────────────────────────────────────
log "Writing Vault policies..."

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
POLICY_DIR="${SCRIPT_DIR}/../policies"

vault policy write claimx-backend "${POLICY_DIR}/claimx-backend-policy.hcl"
vault policy write claimx-jenkins "${POLICY_DIR}/claimx-jenkins-policy.hcl"

ok "Policies written"

# ── 6. Bind K8s Service Accounts to Vault Roles ──────────────────────────────
log "Creating Kubernetes auth roles..."

vault write auth/kubernetes/role/claimx-backend \
    bound_service_account_names="claimx-backend" \
    bound_service_account_namespaces="claimx" \
    policies="claimx-backend" \
    ttl="1h" \
    max_ttl="24h"

ok "Kubernetes role 'claimx-backend' created"

# ── 7. Enable AppRole for Jenkins ─────────────────────────────────────────────
log "Enabling AppRole auth for Jenkins..."
vault auth enable approle 2>/dev/null || log "AppRole already enabled"

vault write auth/approle/role/jenkins-claimx \
    token_policies="claimx-jenkins" \
    token_ttl="1h" \
    token_max_ttl="4h" \
    secret_id_ttl="24h" \
    secret_id_num_uses="10"

# Get role-id for Jenkins configuration
ROLE_ID=$(vault read -field=role_id auth/approle/role/jenkins-claimx/role-id)
log "Jenkins AppRole Role ID: ${ROLE_ID}"
log "Store this in Jenkins credential store as 'vault-role-id'"

ok "AppRole configured for Jenkins"

# ── 8. Enable Audit Logging ────────────────────────────────────────────────────
log "Enabling Vault audit logging..."
vault audit enable file file_path=/vault/logs/audit.log 2>/dev/null || log "Audit log already enabled"
ok "Vault audit logging enabled"

echo ""
ok "=== Vault Setup Complete ==="
log "Next steps:"
log "  1. Install Vault Agent Injector in the cluster (helm)"
log "  2. Annotate backend pod SA with vault.hashicorp.com/agent-inject annotations"
log "  3. Remove static Kubernetes Secrets (secrets.yaml) after Vault integration"
log "  4. Test: vault kv get secret/claimx/production/app"
