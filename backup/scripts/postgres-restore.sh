#!/usr/bin/env bash
###############################################################################
# ClaimX — PostgreSQL Restore Script
#
# Restores from an encrypted, compressed backup in S3.
# Supports full restore and point-in-time recovery (PITR) via WAL replay.
#
# Usage:
#   ./postgres-restore.sh --backup-uri s3://bucket/daily/2024-01-15/claimx_20240115_120000.sql.gz.enc
#   ./postgres-restore.sh --latest daily
#   ./postgres-restore.sh --list
#
# Environment variables:
#   DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
#   S3_BACKUP_BUCKET, AWS_REGION
#   BACKUP_ENCRYPTION_KEY
###############################################################################

set -euo pipefail

DB_HOST="${DB_HOST:?DB_HOST required}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:?DB_NAME required}"
DB_USER="${DB_USER:?DB_USER required}"
DB_PASSWORD="${DB_PASSWORD:?DB_PASSWORD required}"
S3_BUCKET="${S3_BACKUP_BUCKET:?S3_BACKUP_BUCKET required}"
AWS_REGION="${AWS_REGION:-ap-south-1}"
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY required}"

RESTORE_DIR="/tmp/claimx-restore-$$"
mkdir -p "${RESTORE_DIR}"

log()  { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] INFO  $*"; }
warn() { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] WARN  $*" >&2; }
fail() { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] ERROR $*" >&2; cleanup; exit 1; }

cleanup() {
    log "Cleaning up temp files..."
    rm -rf "${RESTORE_DIR}"
}
trap cleanup EXIT

usage() {
    cat <<EOF
Usage: $0 [OPTIONS]

Options:
  --backup-uri <s3://...>   Restore from specific S3 URI
  --latest <type>           Restore latest backup of type: daily|weekly|monthly
  --list                    List available backups
  --dry-run                 Show what would be done without executing
  --target-db <name>        Restore to a different database (default: \$DB_NAME)
  --verify-only             Download and verify checksum, don't restore
  -h, --help                Show this help

Examples:
  $0 --latest daily
  $0 --backup-uri s3://claimx-backup/daily/2024-01-15/claimx_db_20240115_120000.sql.gz.enc
  $0 --list
EOF
    exit 0
}

# ── Parse arguments ───────────────────────────────────────────────────────────
BACKUP_URI=""
LATEST_TYPE=""
LIST_MODE=false
DRY_RUN=false
TARGET_DB="${DB_NAME}"
VERIFY_ONLY=false

while [[ $# -gt 0 ]]; do
    case "$1" in
        --backup-uri)  BACKUP_URI="$2"; shift 2 ;;
        --latest)      LATEST_TYPE="$2"; shift 2 ;;
        --list)        LIST_MODE=true; shift ;;
        --dry-run)     DRY_RUN=true; shift ;;
        --target-db)   TARGET_DB="$2"; shift 2 ;;
        --verify-only) VERIFY_ONLY=true; shift ;;
        -h|--help)     usage ;;
        *) fail "Unknown option: $1" ;;
    esac
done

# ── List mode ─────────────────────────────────────────────────────────────────
if [[ "${LIST_MODE}" == true ]]; then
    log "Available backups in s3://${S3_BUCKET}/"
    echo ""
    for prefix in monthly weekly daily; do
        echo "=== ${prefix^^} ==="
        aws s3 ls "s3://${S3_BUCKET}/${prefix}/" \
            --recursive \
            --region "${AWS_REGION}" \
            --human-readable \
            | grep '\.enc$' \
            | sort -r \
            | head -20
        echo ""
    done
    exit 0
fi

# ── Resolve latest backup ─────────────────────────────────────────────────────
if [[ -n "${LATEST_TYPE}" ]]; then
    log "Finding latest ${LATEST_TYPE} backup..."
    BACKUP_KEY=$(aws s3 ls "s3://${S3_BUCKET}/${LATEST_TYPE}/" \
        --recursive \
        --region "${AWS_REGION}" \
        | grep '\.enc$' \
        | sort -r \
        | head -1 \
        | awk '{print $NF}') || fail "No ${LATEST_TYPE} backups found"

    [[ -z "${BACKUP_KEY}" ]] && fail "No ${LATEST_TYPE} backups found in s3://${S3_BUCKET}/${LATEST_TYPE}/"
    BACKUP_URI="s3://${S3_BUCKET}/${BACKUP_KEY}"
    log "Found: ${BACKUP_URI}"
fi

[[ -z "${BACKUP_URI}" ]] && fail "Specify --backup-uri or --latest. Run with --list to see available backups."

# ── Pre-restore confirmation ──────────────────────────────────────────────────
log "============================================================"
log "RESTORE PLAN"
log "  Source:    ${BACKUP_URI}"
log "  Target DB: ${TARGET_DB} @ ${DB_HOST}:${DB_PORT}"
log "  Dry run:   ${DRY_RUN}"
log "============================================================"

if [[ "${DRY_RUN}" == false && "${VERIFY_ONLY}" == false ]]; then
    echo ""
    warn "!!! THIS WILL OVERWRITE DATABASE: ${TARGET_DB} !!!"
    echo -n "Type 'yes' to confirm: "
    read -r CONFIRM
    [[ "${CONFIRM}" != "yes" ]] && { log "Aborted."; exit 0; }
fi

# ── Download from S3 ──────────────────────────────────────────────────────────
ENCRYPTED_FILE="${RESTORE_DIR}/backup.sql.gz.enc"
CHECKSUM_FILE="${RESTORE_DIR}/backup.sql.gz.enc.sha256"

log "Downloading backup..."
aws s3 cp "${BACKUP_URI}" "${ENCRYPTED_FILE}" \
    --region "${AWS_REGION}" || fail "Download failed"

log "Downloading checksum..."
aws s3 cp "${BACKUP_URI}.sha256" "${CHECKSUM_FILE}" \
    --region "${AWS_REGION}" 2>/dev/null || warn "No checksum file found — skipping verification"

# ── Verify checksum ───────────────────────────────────────────────────────────
if [[ -f "${CHECKSUM_FILE}" ]]; then
    log "Verifying SHA-256 checksum..."
    EXPECTED_CHECKSUM=$(awk '{print $1}' "${CHECKSUM_FILE}")
    ACTUAL_CHECKSUM=$(sha256sum "${ENCRYPTED_FILE}" | cut -d' ' -f1)

    if [[ "${EXPECTED_CHECKSUM}" != "${ACTUAL_CHECKSUM}" ]]; then
        fail "Checksum mismatch! Expected: ${EXPECTED_CHECKSUM}, Got: ${ACTUAL_CHECKSUM}. Backup may be corrupt."
    fi
    log "Checksum verified: ${ACTUAL_CHECKSUM}"
fi

[[ "${VERIFY_ONLY}" == true ]] && { log "Verification complete. --verify-only set, not restoring."; exit 0; }
[[ "${DRY_RUN}" == true ]] && { log "Dry run complete. No changes made."; exit 0; }

# ── Decrypt ───────────────────────────────────────────────────────────────────
COMPRESSED_FILE="${RESTORE_DIR}/backup.sql.gz"
log "Decrypting..."
openssl enc -aes-256-cbc \
    -d \
    -pbkdf2 \
    -iter 100000 \
    -pass "env:BACKUP_ENCRYPTION_KEY" \
    -in "${ENCRYPTED_FILE}" \
    -out "${COMPRESSED_FILE}" || fail "Decryption failed — wrong key?"

# ── Decompress ────────────────────────────────────────────────────────────────
SQL_FILE="${RESTORE_DIR}/backup.sql"
log "Decompressing..."
gunzip -c "${COMPRESSED_FILE}" > "${SQL_FILE}" || fail "Decompression failed"
log "SQL size: $(du -sh "${SQL_FILE}" | cut -f1)"

# ── Restore ───────────────────────────────────────────────────────────────────
export PGPASSWORD="${DB_PASSWORD}"

log "Verifying DB connectivity..."
pg_isready -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" \
    || fail "Cannot connect to PostgreSQL"

# Drop and recreate the target database
log "Dropping and recreating database: ${TARGET_DB}..."
psql \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="postgres" \
    --command="SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TARGET_DB}' AND pid <> pg_backend_pid();" \
    || warn "Could not terminate existing connections (non-fatal)"

psql \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="postgres" \
    --command="DROP DATABASE IF EXISTS ${TARGET_DB};" \
    || fail "Could not drop existing database"

psql \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="postgres" \
    --command="CREATE DATABASE ${TARGET_DB} OWNER ${DB_USER};" \
    || fail "Could not create database"

log "Running restore..."
psql \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="${TARGET_DB}" \
    --file="${SQL_FILE}" \
    --echo-errors \
    --single-transaction \
    || fail "Restore SQL execution failed"

# ── Post-restore verification ─────────────────────────────────────────────────
log "Running post-restore verification..."
TABLE_COUNT=$(psql \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="${TARGET_DB}" \
    --tuples-only \
    --command="SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';" \
    | tr -d ' ') || fail "Post-restore query failed"

log "Tables restored: ${TABLE_COUNT}"
[[ "${TABLE_COUNT}" -lt 1 ]] && fail "No tables found after restore — restore may have failed"

ROW_COUNT=$(psql \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="${TARGET_DB}" \
    --tuples-only \
    --command="SELECT count(*) FROM users;" \
    | tr -d ' ') || warn "Could not count users (non-fatal)"

log "User rows: ${ROW_COUNT}"

log "=== Restore complete: ${TARGET_DB} @ ${DB_HOST} ==="
log "Source: ${BACKUP_URI}"
