# Procedure 04: Post-Recovery Data Integrity Verification

**Last Updated:** June 2026
**Owner:** Platform Engineering Team
**Applies To:** All recovery scenarios — MUST be run after any database/platform recovery

---

## Overview

This procedure validates that no data was lost or corrupted during a recovery event.
It must be executed after completing any of the following:
- Database PITR restore
- S3 backup restore
- Full DR failover
- Any unplanned database restart

---

## Step 1 — Table Row Count Verification

```bash
# Connect to the recovered database
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT
  'users'     AS table_name, count(*) AS row_count FROM users
UNION ALL SELECT
  'claims',                  count(*)              FROM claims
UNION ALL SELECT
  'documents',               count(*)              FROM documents
UNION ALL SELECT
  'claim_notes',             count(*)              FROM claim_notes
UNION ALL SELECT
  'claim_status_history',    count(*)              FROM claim_status_history
UNION ALL SELECT
  'roles',                   count(*)              FROM roles
ORDER BY table_name;
"
```

**Compare against last known good counts** (from Grafana dashboard or pre-incident records).

| Table | Last Known Count | Post-Recovery Count | Δ (difference) | Status |
|-------|-----------------|--------------------|----|--------|
| users | | | | ☐ OK |
| claims | | | | ☐ OK |
| documents | | | | ☐ OK |
| claim_notes | | | | ☐ OK |
| claim_status_history | | | | ☐ OK |
| roles | | | | ☐ OK |

---

## Step 2 — Data Freshness Check

```bash
# Verify latest records match expected timeline
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT 'Latest user created'  AS metric, max(created_at)::text AS value FROM users
UNION ALL SELECT
  'Latest claim created',                max(created_at)::text         FROM claims
UNION ALL SELECT
  'Latest claim updated',                max(updated_at)::text         FROM claims
UNION ALL SELECT
  'Latest document uploaded',            max(created_at)::text         FROM documents
UNION ALL SELECT
  'Latest status change',                max(changed_at)::text         FROM claim_status_history;
"
```

> **RPO Validation:** The gap between the "latest" timestamps and the incident start time
> is your actual RPO. It should be within the target (1 hour for backup restore, < 5 min for PITR).

---

## Step 3 — Referential Integrity Check

```bash
# Ensure no orphaned records exist
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
-- Claims with no matching user
SELECT 'Orphaned claims (no user)' AS check_name,
  count(*) AS count
FROM claims c
LEFT JOIN users u ON c.customer_id = u.id
WHERE u.id IS NULL

UNION ALL

-- Documents with no matching claim
SELECT 'Orphaned documents (no claim)',
  count(*)
FROM documents d
LEFT JOIN claims c ON d.claim_id = c.id
WHERE c.id IS NULL

UNION ALL

-- Notes with no matching claim
SELECT 'Orphaned notes (no claim)',
  count(*)
FROM claim_notes n
LEFT JOIN claims c ON n.claim_id = c.id
WHERE c.id IS NULL

UNION ALL

-- Status history with no matching claim
SELECT 'Orphaned status history (no claim)',
  count(*)
FROM claim_status_history h
LEFT JOIN claims c ON h.claim_id = c.id
WHERE c.id IS NULL;
"
```

> All counts should be **0**. Non-zero counts indicate data corruption during recovery.

---

## Step 4 — Application-Level Verification

```bash
# Test API endpoints return correct data
# Login as admin
TOKEN=$(curl -s -X POST https://api.claimx.com/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@claimx.com","password":"Admin@ClaimX2024!"}' \
  | python -m json.tool | grep access_token | cut -d'"' -f4)

# Get claims list
curl -s https://api.claimx.com/api/v1/claims/ \
  -H "Authorization: Bearer ${TOKEN}" \
  | python -m json.tool | head -20

# Get platform stats (admin)
curl -s https://api.claimx.com/api/v1/admin/stats \
  -H "Authorization: Bearer ${TOKEN}" \
  | python -m json.tool
```

---

## Step 5 — File Storage Verification

```bash
# Verify uploaded documents are accessible
kubectl exec -it deploy/claimx-backend -n claimx -- \
  ls -la /app/uploads/documents/ | head -20

# Count uploaded files
kubectl exec -it deploy/claimx-backend -n claimx -- \
  find /app/uploads -type f | wc -l

# Compare with database document count
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "SELECT count(*) AS db_document_count FROM documents;"
```

> File count should approximately match database document count. Some difference
> is acceptable if files are stored in S3 and referenced by URL.

---

## Step 6 — Monitoring Verification

```bash
# Ensure Prometheus is scraping the recovered services
curl -s http://prometheus:9090/api/v1/targets \
  | python -m json.tool \
  | grep -A3 "claimx"

# Check for active alerts
curl -s http://prometheus:9090/api/v1/alerts \
  | python -m json.tool \
  | grep -E "alertname|state"

# Verify Grafana dashboards load
echo "
╔══════════════════════════════════════════════════════╗
║  GRAFANA DASHBOARD CHECKS                            ║
╠══════════════════════════════════════════════════════╣
║  [ ] Application dashboard: metrics flowing          ║
║  [ ] Database dashboard: connections, queries visible ║
║  [ ] Infrastructure dashboard: CPU, memory reporting  ║
╚══════════════════════════════════════════════════════╝
"
```

---

## Step 7 — Log Shipping Verification

```bash
# Verify Filebeat is shipping logs to Elasticsearch
kubectl logs -l app=filebeat -n claimx --tail=10

# Check Elasticsearch has recent logs
curl -s "http://elasticsearch:9200/claimx-*/_count" \
  | python -m json.tool

# Search for recent log entries
curl -s "http://elasticsearch:9200/claimx-*/_search?size=1&sort=@timestamp:desc" \
  | python -m json.tool | grep "@timestamp"
```

---

## Final Report

Complete this report and attach to the incident ticket:

```
╔════════════════════════════════════════════════════════════╗
║  DATA INTEGRITY VERIFICATION REPORT                        ║
╠════════════════════════════════════════════════════════════╣
║                                                            ║
║  Date:           _______________                           ║
║  Incident ID:    _______________                           ║
║  Verified By:    _______________                           ║
║                                                            ║
║  Recovery Type:  [ ] PITR  [ ] Backup  [ ] Full DR         ║
║                                                            ║
║  ─── Results ─────────────────────────────────────────     ║
║  Row counts match:           [ ] YES  [ ] NO               ║
║  Data freshness within RPO:  [ ] YES  [ ] NO               ║
║  Referential integrity OK:   [ ] YES  [ ] NO               ║
║  API endpoints working:      [ ] YES  [ ] NO               ║
║  File storage intact:        [ ] YES  [ ] NO               ║
║  Monitoring active:          [ ] YES  [ ] NO               ║
║  Log shipping active:        [ ] YES  [ ] NO               ║
║                                                            ║
║  Actual RPO:  _______ (target: 1 hour)                     ║
║  Actual RTO:  _______ (target: 4 hours)                    ║
║                                                            ║
║  Overall Status: [ ] PASS  [ ] FAIL                        ║
║                                                            ║
║  Notes: _____________________________________________      ║
║         _____________________________________________      ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
```
