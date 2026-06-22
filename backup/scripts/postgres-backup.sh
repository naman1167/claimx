#!/usr/bin/env bash
###############################################################################
# ClaimX — PostgreSQL Automated Backup Script
#
# Performs pg_dump with AES-256 encryption, gzip compression, S3 upload,
# and SNS alerting. Designed to run as a Kubernetes CronJob.
#
# Environment variables (injected by Vault Agent or Kubernetes Secrets):
#   DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
#   S3_BACKUP_BUCKET, AWS_REGION
#   BACKUP_ENCRYPTION_KEY       — 32-byte AES key (base64 encoded)
#   SNS_ALERT_TOPIC_ARN         — for failure notifications
#   BACKUP_RETENTION_DAYS_DAILY   (default: 7)
#   BACKUP_RETENTION_DAYS_WEEKLY  (default: 30)
#   BACKUP_RETENTION_DAYS_MONTHLY (default: 365)
###############################################################################

set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────────────
DB_HOST="${DB_HOST:?DB_HOST required}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:?DB_NAME required}"
DB_USER="${DB_USER:?DB_USER required}"
DB_PASSWORD="${DB_PASSWORD:?DB_PASSWORD required}"
S3_BUCKET="${S3_BACKUP_BUCKET:?S3_BACKUP_BUCKET required}"
AWS_REGION="${AWS_REGION:-ap-south-1}"
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY required}"
SNS_TOPIC="${SNS_ALERT_TOPIC_ARN:-}"
DAILY_RETENTION="${BACKUP_RETENTION_DAYS_DAILY:-7}"
WEEKLY_RETENTION="${BACKUP_RETENTION_DAYS_WEEKLY:-30}"
MONTHLY_RETENTION="${BACKUP_RETENTION_DAYS_MONTHLY:-365}"

TIMESTAMP=$(date -u '+%Y%m%d_%H%M%S')
DATE=$(date -u '+%Y-%m-%d')
DOW=$(date -u '+%u')   # 1=Monday ... 7=Sunday
DOM=$(date -u '+%d')   # day of month (01-31)
BACKUP_DIR="/tmp/claimx-backup"
HOSTNAME_SAFE=$(echo "${DB_HOST}" | tr '.' '-')

mkdir -p "${BACKUP_DIR}"

log()  { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] INFO  $*"; }
warn() { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] WARN  $*" >&2; }
fail() { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] ERROR $*" >&2; send_alert "FAILED" "$*"; exit 1; }

send_alert() {
    local status="$1"
    local message="$2"
    if [[ -n "${SNS_TOPIC}" ]]; then
        aws sns publish \
            --region "${AWS_REGION}" \
            --topic-arn "${SNS_TOPIC}" \
            --subject "ClaimX Backup ${status}: ${DB_NAME}" \
            --message "Backup ${status} at ${TIMESTAMP}. DB: ${DB_NAME}@${DB_HOST}. Message: ${message}" \
            2>/dev/null || warn "SNS publish failed"
    fi
}

# ── Determine backup type ─────────────────────────────────────────────────────
if [[ "${DOM}" == "01" ]]; then
    BACKUP_TYPE="monthly"
    S3_PREFIX="monthly"
    RETENTION_DAYS="${MONTHLY_RETENTION}"
elif [[ "${DOW}" == "7" ]]; then
    BACKUP_TYPE="weekly"
    S3_PREFIX="weekly"
    RETENTION_DAYS="${WEEKLY_RETENTION}"
else
    BACKUP_TYPE="daily"
    S3_PREFIX="daily"
    RETENTION_DAYS="${DAILY_RETENTION}"
fi

log "Starting ${BACKUP_TYPE} backup of ${DB_NAME}"

# ── Verify connectivity ───────────────────────────────────────────────────────
export PGPASSWORD="${DB_PASSWORD}"
pg_isready -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" \
    || fail "Cannot connect to PostgreSQL at ${DB_HOST}:${DB_PORT}"

# ── pg_dump ───────────────────────────────────────────────────────────────────
RAW_FILE="${BACKUP_DIR}/${DB_NAME}_${BACKUP_TYPE}_${TIMESTAMP}.sql"
COMPRESSED_FILE="${RAW_FILE}.gz"
ENCRYPTED_FILE="${COMPRESSED_FILE}.enc"

log "Running pg_dump..."
pg_dump \
    --host="${DB_HOST}" \
    --port="${DB_PORT}" \
    --username="${DB_USER}" \
    --dbname="${DB_NAME}" \
    --format=plain \
    --no-password \
    --verbose \
    --schema=public \
    --create \
    --clean \
    --if-exists \
    --quote-all-identifiers \
    --lock-wait-timeout=30s \
    > "${RAW_FILE}" || fail "pg_dump failed"

log "Dump size: $(du -sh "${RAW_FILE}" | cut -f1)"

# ── Compress ──────────────────────────────────────────────────────────────────
log "Compressing with gzip (level 9)..."
gzip -9 "${RAW_FILE}"

log "Compressed size: $(du -sh "${COMPRESSED_FILE}" | cut -f1)"

# ── Encrypt with AES-256-CBC ──────────────────────────────────────────────────
log "Encrypting with AES-256-CBC..."
DECODED_KEY=$(echo "${BACKUP_ENCRYPTION_KEY}" | base64 -d | xxd -p -c 256 | tr -d '\n')

openssl enc -aes-256-cbc \
    -pbkdf2 \
    -iter 100000 \
    -salt \
    -pass "env:BACKUP_ENCRYPTION_KEY" \
    -in "${COMPRESSED_FILE}" \
    -out "${ENCRYPTED_FILE}" || fail "Encryption failed"

rm -f "${COMPRESSED_FILE}"

# ── Checksum ──────────────────────────────────────────────────────────────────
CHECKSUM=$(sha256sum "${ENCRYPTED_FILE}" | cut -d' ' -f1)
echo "${CHECKSUM}  ${ENCRYPTED_FILE}" > "${ENCRYPTED_FILE}.sha256"
log "SHA-256: ${CHECKSUM}"

# ── Upload to S3 ──────────────────────────────────────────────────────────────
S3_KEY="${S3_PREFIX}/${DATE}/${DB_NAME}_${TIMESTAMP}.sql.gz.enc"
S3_URI="s3://${S3_BUCKET}/${S3_KEY}"

log "Uploading to ${S3_URI}..."
aws s3 cp "${ENCRYPTED_FILE}" "${S3_URI}" \
    --region "${AWS_REGION}" \
    --sse aws:kms \
    --metadata "backup-type=${BACKUP_TYPE},db=${DB_NAME},timestamp=${TIMESTAMP},checksum=${CHECKSUM}" \
    --storage-class STANDARD_IA \
    || fail "S3 upload failed"

aws s3 cp "${ENCRYPTED_FILE}.sha256" "${S3_URI}.sha256" \
    --region "${AWS_REGION}" \
    --sse aws:kms \
    || warn "Checksum upload failed (non-fatal)"

log "Upload complete"

# ── Verify upload ─────────────────────────────────────────────────────────────
S3_SIZE=$(aws s3api head-object \
    --bucket "${S3_BUCKET}" \
    --key "${S3_KEY}" \
    --region "${AWS_REGION}" \
    --query 'ContentLength' \
    --output text 2>/dev/null) || fail "Cannot verify S3 object"

LOCAL_SIZE=$(wc -c < "${ENCRYPTED_FILE}")
if [[ "${S3_SIZE}" != "${LOCAL_SIZE}" ]]; then
    fail "S3 size (${S3_SIZE}) != local size (${LOCAL_SIZE}). Upload may be corrupt."
fi
log "S3 verification passed (${S3_SIZE} bytes)"

# ── Record backup metadata to DynamoDB ───────────────────────────────────────
aws dynamodb put-item \
    --region "${AWS_REGION}" \
    --table-name "claimx-backup-registry" \
    --item "{
        \"backup_id\": {\"S\": \"${DB_NAME}_${TIMESTAMP}\"},
        \"backup_type\": {\"S\": \"${BACKUP_TYPE}\"},
        \"db_name\": {\"S\": \"${DB_NAME}\"},
        \"s3_uri\": {\"S\": \"${S3_URI}\"},
        \"checksum\": {\"S\": \"${CHECKSUM}\"},
        \"size_bytes\": {\"N\": \"${LOCAL_SIZE}\"},
        \"timestamp\": {\"S\": \"${TIMESTAMP}\"},
        \"ttl\": {\"N\": \"$(date -d "+${RETENTION_DAYS} days" '+%s' 2>/dev/null || date -v "+${RETENTION_DAYS}d" '+%s')\"}
    }" 2>/dev/null || warn "DynamoDB registry update failed (non-fatal)"

# ── Cleanup local temp files ──────────────────────────────────────────────────
rm -f "${ENCRYPTED_FILE}" "${ENCRYPTED_FILE}.sha256"
log "Local temp files cleaned"

# ── Success notification ──────────────────────────────────────────────────────
send_alert "SUCCESS" "Backup completed. S3: ${S3_URI} (${LOCAL_SIZE} bytes)"

log "=== Backup complete: ${BACKUP_TYPE} | ${DB_NAME} | ${TIMESTAMP} ==="
log "S3 URI: ${S3_URI}"
log "Retention: ${RETENTION_DAYS} days"
