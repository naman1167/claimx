# Procedure 01: Database Recovery

**Last Updated:** June 2026
**Owner:** Platform Engineering Team
**Applies To:** PostgreSQL (RDS) — ClaimX production database

---

## Prerequisites

Before starting any database recovery, ensure you have:

- [ ] AWS CLI configured with production credentials
- [ ] `kubectl` access to the ClaimX EKS cluster
- [ ] Access to S3 backup bucket (`claimx-backup-prod`)
- [ ] Database encryption key (stored in Vault)
- [ ] Communication channel open with stakeholders

---

## Procedure A — Point-in-Time Recovery (PITR)

**When:** Data corruption within the last 7 days. You need to restore to an exact timestamp.

**RTO:** ~30 minutes | **RPO:** To-the-second accuracy

### Step 1: Identify the Recovery Point

```bash
# Determine the exact timestamp BEFORE the corruption occurred
# Check application logs for the last known good transaction
kubectl logs -l app=claimx-backend -n claimx --since=2h | grep -E "claim_id|transaction"

# Check RDS automated backup window
aws rds describe-db-instances \
  --db-instance-identifier claimx-production \
  --region ap-south-1 \
  --query 'DBInstances[0].{LatestRestorableTime:LatestRestorableTime,BackupWindow:PreferredBackupWindow}'
```

### Step 2: Create PITR Instance

```bash
# Replace RECOVERY_TIME with the timestamp just before corruption
RECOVERY_TIME="2026-06-15T10:30:00Z"

aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier claimx-production \
  --target-db-instance-identifier claimx-production-pitr \
  --restore-time "${RECOVERY_TIME}" \
  --db-instance-class db.t3.medium \
  --no-publicly-accessible \
  --vpc-security-group-ids "sg-PRODUCTION_SG_ID" \
  --db-subnet-group-name "claimx-db-subnet-group" \
  --region ap-south-1

echo "PITR restore initiated. Estimated time: 15-30 minutes."
```

### Step 3: Wait for Instance

```bash
echo "Waiting for PITR instance to become available..."
aws rds wait db-instance-available \
  --db-instance-identifier claimx-production-pitr \
  --region ap-south-1

# Get the new endpoint
PITR_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier claimx-production-pitr \
  --region ap-south-1 \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text)

echo "PITR Instance Ready: ${PITR_ENDPOINT}"
```

### Step 4: Validate Recovered Data

```bash
# Connect to PITR instance and verify data integrity
PGPASSWORD="${DB_PASSWORD}" psql -h "${PITR_ENDPOINT}" -U claimx_user -d claimx_db -c "
SELECT
  (SELECT count(*) FROM users) AS total_users,
  (SELECT count(*) FROM claims) AS total_claims,
  (SELECT count(*) FROM documents) AS total_documents,
  (SELECT max(created_at) FROM claims) AS latest_claim,
  (SELECT max(updated_at) FROM claims) AS latest_update;
"
```

### Step 5: Switch Backend to PITR Instance

```bash
# Update the database endpoint in Kubernetes
kubectl patch configmap claimx-backend-config -n claimx \
  --type=merge \
  -p "{\"data\":{\"DB_HOST\":\"${PITR_ENDPOINT}\"}}"

# Rolling restart to pick up new config
kubectl rollout restart deployment/claimx-backend -n claimx
kubectl rollout status deployment/claimx-backend -n claimx --timeout=120s

# Verify backend connectivity
kubectl logs -l app=claimx-backend -n claimx --tail=20 | grep -i "database\|connect"
```

### Step 6: Cleanup

```bash
# Once verified, rename PITR instance to replace original (optional)
# Or keep both and decommission original after 48h observation period

# Delete old instance (AFTER 48h verification period)
# aws rds delete-db-instance \
#   --db-instance-identifier claimx-production \
#   --skip-final-snapshot \
#   --region ap-south-1
```

---

## Procedure B — Restore from S3 Backup

**When:** PITR not available (>7 days), or need to restore to a specific daily backup.

**RTO:** ~1-2 hours | **RPO:** Up to 24 hours (daily backup interval)

### Step 1: List Available Backups

```bash
# List daily backups (most recent first)
aws s3 ls s3://claimx-backup-prod/daily/ \
  --region ap-south-1 \
  | sort -r | head -10

# List hourly backups (if configured)
aws s3 ls s3://claimx-backup-prod/hourly/ \
  --region ap-south-1 \
  | sort -r | head -10
```

### Step 2: Download and Decrypt Backup

```bash
# Using the automated restore script
BACKUP_ENCRYPTION_KEY=$(vault kv get -field=encryption_key secret/claimx/backup)

DB_HOST="claimx-production.xxxxx.ap-south-1.rds.amazonaws.com" \
DB_NAME="claimx_db" \
DB_USER="claimx_user" \
DB_PASSWORD="${DB_PASSWORD}" \
S3_BACKUP_BUCKET="claimx-backup-prod" \
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY}" \
  ./backup/scripts/postgres-restore.sh --latest daily
```

### Step 3: Verify Restoration

Follow the Data Integrity Verification procedure (`04-data-integrity-verification.md`).

---

## Procedure C — Fresh Database Setup (Nuclear Option)

**When:** Complete database loss with no backups available. Extremely rare.

**RTO:** 2+ hours | **RPO:** Total data loss

### Step 1: Create New RDS Instance via Terraform

```bash
cd terraform
terraform apply \
  --target=module.rds \
  -var="db_instance_class=db.t3.medium" \
  --auto-approve
```

### Step 2: Run Database Migrations

```bash
# The backend auto-runs migrations on startup
kubectl rollout restart deployment/claimx-backend -n claimx

# Verify tables were created
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "\dt"
```

### Step 3: Recreate Admin User

```bash
# Admin is auto-bootstrapped from environment variables
# Verify admin exists
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "SELECT id, email, role FROM users WHERE email = 'admin@claimx.com';"
```

---

## Post-Recovery Checklist

After ANY database recovery, complete these steps:

- [ ] Verify all tables exist and have expected row counts
- [ ] Test login with admin credentials
- [ ] Submit a test claim and verify it flows through
- [ ] Check Grafana database dashboard for anomalies
- [ ] Monitor error rates in Prometheus for 30 minutes
- [ ] Update incident timeline with actual RTO/RPO achieved
- [ ] Notify stakeholders of recovery completion
- [ ] Schedule post-mortem within 24 hours
