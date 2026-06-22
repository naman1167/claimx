# ClaimX — Backup & Restore

## Deliverable #8: Backup Procedures

---

## 1. Overview

ClaimX implements automated backup and restore procedures for the PostgreSQL database with encrypted storage on Amazon S3.

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  PostgreSQL  │───►│  Backup      │───►│  Amazon S3   │
│  Database    │    │  Script      │    │  (encrypted) │
└──────────────┘    │  • pg_dump   │    └──────────────┘
                    │  • compress  │
                    │  • encrypt   │    ┌──────────────┐
                    │  • upload    │───►│  Restore     │
                    └──────────────┘    │  Script      │
                                       │  • download  │
                                       │  • decrypt   │
                                       │  • restore   │
                                       └──────────────┘
```

---

## 2. Backup Strategy

| Type | Schedule | Retention | Size (approx) |
|------|----------|-----------|---------------|
| **Full Backup** | Daily at 2:00 AM | 30 days | ~500MB |
| **Incremental** | Every 6 hours | 7 days | ~50MB |
| **WAL Archiving** | Continuous | 7 days | Varies |

### Retention Policy:

| Period | Kept |
|--------|------|
| Daily | Last 7 days |
| Weekly | Last 4 weeks |
| Monthly | Last 3 months |

---

## 3. Backup Script

**File:** `backup/scripts/postgres-backup.sh`

### What It Does:

```
Step 1: Create PostgreSQL dump (pg_dump --format=custom)
Step 2: Compress with gzip (-9 maximum compression)
Step 3: Encrypt with AES-256 (openssl enc)
Step 4: Upload to S3 with server-side encryption
Step 5: Verify upload integrity (MD5 checksum)
Step 6: Clean up local temporary files
Step 7: Remove old backups per retention policy
Step 8: Send notification (success/failure)
```

### Usage:

```bash
# Full backup
./backup/scripts/postgres-backup.sh --type full

# Incremental backup
./backup/scripts/postgres-backup.sh --type incremental

# Backup with custom retention
./backup/scripts/postgres-backup.sh --type full --retention 60

# Dry run (no actual backup)
./backup/scripts/postgres-backup.sh --dry-run
```

### Environment Variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `PGHOST` | PostgreSQL host | `localhost` |
| `PGPORT` | PostgreSQL port | `5432` |
| `PGUSER` | PostgreSQL user | `claimx` |
| `PGPASSWORD` | PostgreSQL password | — |
| `PGDATABASE` | Database name | `claimx` |
| `S3_BUCKET` | S3 backup bucket | `claimx-backups` |
| `S3_REGION` | S3 region | `ap-south-1` |
| `ENCRYPTION_KEY` | AES-256 key | From Vault |
| `SLACK_WEBHOOK` | Notification URL | — |

---

## 4. Restore Script

**File:** `backup/scripts/postgres-restore.sh`

### What It Does:

```
Step 1: List available backups from S3
Step 2: Download selected backup
Step 3: Verify checksum integrity
Step 4: Decrypt with AES-256
Step 5: Decompress gzip
Step 6: Stop application (drain connections)
Step 7: Restore using pg_restore
Step 8: Run data verification queries
Step 9: Restart application
Step 10: Send notification
```

### Usage:

```bash
# Restore latest backup
./backup/scripts/postgres-restore.sh --latest

# Restore specific backup
./backup/scripts/postgres-restore.sh --backup claimx-full-2026-06-21.dump.gz.enc

# List available backups
./backup/scripts/postgres-restore.sh --list

# Restore to specific point in time (using WAL)
./backup/scripts/postgres-restore.sh --point-in-time "2026-06-21 14:00:00"

# Dry run (verify backup without restoring)
./backup/scripts/postgres-restore.sh --verify-only --backup <backup-file>
```

---

## 5. S3 Configuration

**Location:** `backup/s3/`

### Bucket Structure:

```
s3://claimx-backups/
├── production/
│   ├── daily/
│   │   ├── 2026-06-21/
│   │   │   └── claimx-full-20260621-020000.dump.gz.enc
│   │   └── 2026-06-20/
│   │       └── claimx-full-20260620-020000.dump.gz.enc
│   ├── incremental/
│   │   └── 2026-06-21/
│   │       ├── claimx-incr-20260621-080000.dump.gz.enc
│   │       └── claimx-incr-20260621-140000.dump.gz.enc
│   └── wal/
│       └── <WAL archive files>
│
└── staging/
    └── daily/
        └── ...
```

### S3 Bucket Policy:

| Feature | Setting |
|---------|---------|
| Versioning | Enabled |
| Encryption | SSE-S3 (AES-256) |
| Lifecycle | Transition to Glacier after 90 days |
| Cross-Region | Replicated to `ap-southeast-1` (Singapore) |
| Access | IAM role only (no public) |

---

## 6. Backup Scheduling

**Location:** `backup/schedules/`

### Kubernetes CronJob:

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: claimx-db-backup
  namespace: claimx
spec:
  schedule: "0 2 * * *"           # Daily at 2 AM
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 7
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: claimx-backup:latest
            command: ["/scripts/postgres-backup.sh", "--type", "full"]
            envFrom:
            - secretRef:
                name: claimx-backup-secrets
          restartPolicy: OnFailure
```

### Schedule Summary:

| Job | Cron | Time |
|-----|------|------|
| Full Backup | `0 2 * * *` | Daily 2:00 AM |
| Incremental | `0 */6 * * *` | Every 6 hours |
| Cleanup | `0 3 * * 0` | Sunday 3:00 AM |
| Verify | `0 4 1 * *` | 1st of month 4:00 AM |

---

## 7. Backup Verification

### Automated Checks:

| Check | Frequency | Action on Failure |
|-------|-----------|-------------------|
| Backup file exists | After every backup | Alert + retry |
| File size reasonable | After every backup | Alert |
| Checksum match | After upload | Alert + retry |
| Restore test | Monthly | Alert |
| Data integrity | Monthly | Alert |

### Manual Verification:

```bash
# List recent backups
aws s3 ls s3://claimx-backups/production/daily/ --recursive

# Check backup size
aws s3 ls s3://claimx-backups/production/daily/2026-06-21/ --human-readable

# Test restore to staging
./backup/scripts/postgres-restore.sh \
  --backup claimx-full-20260621-020000.dump.gz.enc \
  --target staging \
  --verify-only
```

---

## 8. Disaster Scenarios

| Scenario | Recovery Using |
|----------|---------------|
| Accidental table drop | Point-in-time recovery (WAL) |
| Database corruption | Full restore from latest backup |
| Region outage | Cross-region S3 replica + restore |
| Ransomware | Versioned S3 backups (immutable) |
