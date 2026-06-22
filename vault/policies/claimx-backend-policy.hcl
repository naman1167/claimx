###############################################################################
# HashiCorp Vault Policy: claimx-backend
#
# Grants the ClaimX backend service account minimum required access.
# Applied via Kubernetes Auth Method:
#   vault write auth/kubernetes/role/claimx-backend \
#     bound_service_account_names=claimx-backend \
#     bound_service_account_namespaces=claimx \
#     policies=claimx-backend \
#     ttl=1h
#
# Secret paths accessed by the backend:
#   secret/data/claimx/production/database  — PostgreSQL credentials
#   secret/data/claimx/production/app       — JWT secret key
#   secret/data/claimx/production/admin     — Bootstrap admin credentials
#   database/creds/claimx-backend-role      — Dynamic PostgreSQL credentials (Phase 4)
###############################################################################

# ── Static Secrets ────────────────────────────────────────────────────────────

# Application config secrets (JWT key, admin bootstrap)
path "secret/data/claimx/production/app" {
  capabilities = ["read"]
}

# Admin bootstrap credentials (read-only — only used at startup)
path "secret/data/claimx/production/admin" {
  capabilities = ["read"]
}

# Database connection credentials (static — replace with dynamic in Phase 4)
path "secret/data/claimx/production/database" {
  capabilities = ["read"]
}

# ── Dynamic Database Credentials ──────────────────────────────────────────────
# Vault Database Secrets Engine generates short-lived PostgreSQL users.
# The backend gets a unique username/password valid for 1 hour.
# After 1 hour, Vault auto-rotates the credentials.
# This eliminates static DB passwords entirely.

path "database/creds/claimx-backend-role" {
  capabilities = ["read"]
}

# ── PKI — TLS Certificates (Future) ──────────────────────────────────────────
# For mutual TLS between backend and database
path "pki/issue/claimx-backend" {
  capabilities = ["create", "update"]
}

# ── Token Self-Renewal ────────────────────────────────────────────────────────
# Allow the backend to renew its own Vault token before it expires
path "auth/token/renew-self" {
  capabilities = ["update"]
}

path "auth/token/lookup-self" {
  capabilities = ["read"]
}

# ── Deny Everything Else ──────────────────────────────────────────────────────
# Vault uses default-deny — this comment is just explicit documentation
# that anything not listed above is implicitly denied.
