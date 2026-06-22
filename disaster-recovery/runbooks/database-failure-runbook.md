# Runbook: Database Failure Recovery

**RTO Target:** 5 minutes (RDS Multi-AZ automatic failover) / 4 hours (restore from backup)
**RPO Target:** < 5 minutes (Multi-AZ) / 1 hour (backup restore)
**Severity:** P0 — all claims processing stops without database

---

## Detection

- `PostgreSQLDown` — postgres exporter unreachable
- `HighConnections` — connections > 80% of max_connections
- `SlowQueries` — queries taking > 30 seconds
- `Deadlocks` — deadlock rate spikes
- `ReplicationLag` — RDS replica lag > 30 seconds
- HTTP 500 spike in backend (database connectivity errors)

---

## Immediate Assessment (< 2 min)

```bash
# Check RDS status
aws rds describe-db-instances \
  --db-instance-identifier claimx-production \
  --region ap-south-1 \
  --query 'DBInstances[0].{Status:DBInstanceStatus,AZ:AvailabilityZone,Endpoint:Endpoint.Address,MultiAZ:MultiAZ}'

# Check recent RDS events
aws rds describe-events \
  --source-identifier claimx-production \
  --source-type db-instance \
  --duration 60 \
  --region ap-south-1

# Test connectivity from a pod
kubectl exec -it deploy/claimx-backend -n claimx -- \
  python -c "
import asyncio, asyncpg, os
async def test():
    try:
        conn = await asyncpg.connect(dsn=os.environ['DATABASE_URL'])
        result = await conn.fetchval('SELECT NOW()')
        print('Connected:', result)
    except Exception as e:
        print('FAILED:', e)
asyncio.run(test())
"

# Check backend error rate in Grafana or via Prometheus
curl -s 'http://prometheus:9090/api/v1/query?query=rate(http_requests_total{status=~"5.."}[5m])' \
  | jq '.data.result[0].value[1]'
```

---

## Scenario A — RDS Multi-AZ Failover (Automatic)

RDS Multi-AZ automatically fails over to the standby in a different AZ within ~1-5 minutes.

**You do NOT need to do anything for the failover itself.**

```bash
# Monitor failover progress
aws rds describe-events \
  --source-identifier claimx-production \
  --source-type db-instance \
  --duration 30 \
  --region ap-south-1 \
  --query 'Events[*].{Time:Date,Message:Message}'

# The DNS endpoint remains the same after failover
# However, existing connections are dropped — the backend must reconnect

# Trigger graceful restart to force reconnection
kubectl rollout restart deployment/claimx-backend -n claimx
kubectl rollout status deployment/claimx-backend -n claimx --timeout=120s

# Verify connectivity
kubectl logs -l app=claimx-backend -n claimx --tail=50 | grep -E "database|connect"
```

**Expected timeline:**
- T+0: Failover triggered
- T+1-5: DNS TTL expires, new primary becomes active
- T+5-8: Backend pods reconnect (or rollout restart)
- T+8: Service fully restored

---

## Scenario B — Connection Exhaustion (HighConnections > 80%)

```bash
# Check current connections
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT count(*), state, wait_event_type, wait_event
FROM pg_stat_activity
GROUP BY state, wait_event_type, wait_event
ORDER BY count DESC;"

# Find long-running idle connections
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT pid, now() - query_start AS duration, query, state
FROM pg_stat_activity
WHERE state != 'idle'
AND now() - query_start > interval '30 seconds'
ORDER BY duration DESC;"

# Kill idle connections older than 10 minutes
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state = 'idle'
AND now() - state_change > interval '10 minutes'
AND pid <> pg_backend_pid();"

# If backend has connection pool configured incorrectly, reduce pool size
# Edit SQLAlchemy pool settings via ConfigMap and rollout restart
```

---

## Scenario C — Slow Queries / Performance Degradation

```bash
# Find the slow queries
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT pid, now() - query_start AS duration,
       substring(query, 1, 100) AS query_snippet,
       state, wait_event
FROM pg_stat_activity
WHERE state != 'idle'
AND now() - query_start > interval '5 seconds'
ORDER BY duration DESC
LIMIT 20;"

# Kill a specific slow query (get PID from above)
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "SELECT pg_cancel_backend(<PID>);"

# Check for missing indexes
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT schemaname, tablename, attname, n_distinct, correlation
FROM pg_stats
WHERE tablename IN ('claims', 'documents', 'users')
ORDER BY tablename, attname;"

# Run ANALYZE on hot tables
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "ANALYZE VERBOSE claims; ANALYZE VERBOSE documents;"
```

---

## Scenario D — Database Corrupt / Unrecoverable

**This is a last resort. Declare P0 incident and page all engineers.**

```bash
# 1. Confirm current backup availability
aws s3 ls s3://claimx-backup-prod/daily/ \
  --region ap-south-1 \
  | sort -r | head -5

# 2. Get the latest backup URI
LATEST_BACKUP=$(aws s3 ls s3://claimx-backup-prod/daily/ \
  --recursive --region ap-south-1 \
  | grep '\.enc$' | sort -r | head -1 | awk '{print $NF}')
echo "Restoring from: s3://claimx-backup-prod/${LATEST_BACKUP}"

# 3. Evaluate PITR option (preferred if < 7 days old failure)
# RDS automated backups support point-in-time restore to any second
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier claimx-production \
  --target-db-instance-identifier claimx-production-pitr \
  --restore-time "2024-01-15T10:30:00Z" \  # adjust to just before failure
  --db-instance-class db.t3.medium \
  --publicly-accessible false \
  --region ap-south-1

# Wait for PITR instance to be available (~30 min)
aws rds wait db-instance-available \
  --db-instance-identifier claimx-production-pitr \
  --region ap-south-1

# 4. Update backend to point at PITR instance
NEW_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier claimx-production-pitr \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text \
  --region ap-south-1)

kubectl patch configmap claimx-backend-config -n claimx \
  --type=merge \
  -p "{\"data\":{\"DB_HOST\":\"${NEW_ENDPOINT}\"}}"

kubectl rollout restart deployment/claimx-backend -n claimx

# 5. If PITR not available, restore from S3 backup (see postgres-restore.sh)
DB_HOST="${NEW_ENDPOINT}" \
DB_NAME="claimx_db" \
DB_USER="..." \
DB_PASSWORD="..." \
S3_BACKUP_BUCKET="claimx-backup-prod" \
BACKUP_ENCRYPTION_KEY="..." \
  ./backup/scripts/postgres-restore.sh --latest daily
```

---

## Escalation Matrix

| Scenario | Time | Who |
|----------|------|-----|
| MultiAZ failover (automatic) | T+0 | On-call monitors, no action |
| If not resolved in 10 min | T+10 | On-call engineer |
| Connection exhaustion | T+0 | On-call engineer |
| Slow queries > 5 min | T+5 | Platform engineer |
| Data corruption / P0 | T+0 | All engineers + CTO + Legal (insurance regs) |

---

## Post-Incident

1. Root cause analysis within 24 hours
2. If Multi-AZ failover: check standby promotion time vs RTO target
3. If performance: create index if missing, add to next migration
4. Insurance regulations may require incident report for data unavailability > 1 hour
5. Update RPO/RTO measurements vs actuals in the DR plan
