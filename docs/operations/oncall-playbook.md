# ClaimX On-Call Playbook

## On-Call Responsibilities

The on-call engineer is responsible for:
- Responding to PagerDuty pages within **5 minutes** (P0/P1) or **30 minutes** (P2)
- Following the appropriate runbook for the alert
- Escalating when the runbook doesn't resolve the issue
- Writing a brief incident summary within 24 hours

---

## Alert Severity Matrix

| Severity | Examples | Response Time | Who |
|----------|----------|---------------|-----|
| P0 | Full service outage, data loss, region failure | 5 min, 24×7 | On-call + Platform lead |
| P1 | Partial outage, DB failover, multiple pods down | 10 min, 24×7 | On-call |
| P2 | Single pod crash, high latency, disk > 80% | 30 min, business hours | On-call |
| P3 | Warning-level, non-urgent | Next business day | Team backlog |

---

## First Response Checklist (Any Alert)

```
1. [ ] Acknowledge the PagerDuty alert (stops escalation timer)
2. [ ] Check Grafana dashboard → ClaimX Application
       URL: http://grafana.monitoring.svc/d/claimx-application
3. [ ] Check current pod health:
       kubectl get pods -n claimx
4. [ ] Check recent backend logs:
       kubectl logs -l app=claimx-backend -n claimx --tail=50 --since=5m
5. [ ] Identify which runbook applies (see below)
6. [ ] If unsure: escalate immediately, don't guess on P0/P1
```

---

## Alert → Runbook Mapping

| PagerDuty Alert | Runbook |
|-----------------|---------|
| `BackendDown` | [Pod Failure](../../disaster-recovery/runbooks/pod-failure-runbook.md) |
| `CrashLooping` | [Pod Failure](../../disaster-recovery/runbooks/pod-failure-runbook.md) |
| `PodNotReady` | [Pod Failure](../../disaster-recovery/runbooks/pod-failure-runbook.md) |
| `NodeHighCPU` / `NodeHighMemory` | [Node Failure](../../disaster-recovery/runbooks/node-failure-runbook.md) |
| `DiskSpaceCritical` | [Node Failure](../../disaster-recovery/runbooks/node-failure-runbook.md) |
| `PostgreSQLDown` | [Database Failure](../../disaster-recovery/runbooks/database-failure-runbook.md) |
| `HighConnections` | [Database Failure](../../disaster-recovery/runbooks/database-failure-runbook.md) |
| `ReplicationLag` | [Database Failure](../../disaster-recovery/runbooks/database-failure-runbook.md) |
| `DailyBackupMissed` | [Backup Recovery](#backup-failure-response) |
| `BackupJobFailed` | [Backup Recovery](#backup-failure-response) |
| `ClaimFraudRateHigh` | [Fraud Alert](#fraud-rate-spike-response) |
| `ClaimSubmissionDropped` | [Pod Failure](../../disaster-recovery/runbooks/pod-failure-runbook.md) |
| AWS AZ event | [AZ Failure](../../disaster-recovery/runbooks/az-failure-runbook.md) |
| AWS Region event | [Region Failure](../../disaster-recovery/runbooks/region-failure-runbook.md) |

---

## Backup Failure Response

```bash
# Check why the backup job failed
kubectl get jobs -n claimx -l backup-type=daily | sort -k4 -r | head -5
kubectl describe job <FAILED_JOB_NAME> -n claimx

# Check backup job logs
kubectl logs job/<JOB_NAME> -n claimx

# Manually trigger backup
kubectl create job manual-backup-$(date +%Y%m%d%H%M) \
  --from=cronjob/postgres-backup-daily \
  -n claimx

# Monitor it
kubectl logs -f job/manual-backup-* -n claimx
```

**If S3 upload fails:** Check IRSA permissions on claimx-backup ServiceAccount.
**If DB connection fails:** Follow Database Failure runbook.

---

## Fraud Rate Spike Response

The `ClaimFraudRateHigh` alert fires when > 20% of recent claims are flagged HIGH_RISK.

```bash
# Check fraud scores in last hour
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT
  fraud_score_band,
  count(*) AS count,
  round(count(*) * 100.0 / sum(count(*)) OVER (), 2) AS pct
FROM claims
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY fraud_score_band
ORDER BY count DESC;"

# Check if it's a legitimate spike or a false positive from rule engine
# Look at the actual claims being flagged
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT id, claim_type, amount, fraud_score, fraud_score_band, created_at
FROM claims
WHERE fraud_score_band = 'HIGH_RISK'
AND created_at > NOW() - INTERVAL '1 hour'
ORDER BY fraud_score DESC
LIMIT 20;"
```

**Escalation:** If fraud spike is real (not a false positive from a rule change), alert the Claims Manager and Fraud Investigation team immediately.

---

## Escalation Contacts

| Role | Contact | Hours |
|------|---------|-------|
| Platform Engineering Lead | Slack: @platform-lead | 24×7 for P0 |
| Database Administrator | Slack: @dba | Business hours |
| Claims Operations Manager | Slack: @claims-ops | Business hours |
| AWS TAM | AWS Support Console | 24×7 (Enterprise Support) |
| CTO | Phone (in PagerDuty) | P0 only |

---

## Useful Commands Reference

```bash
# Namespace overview
kubectl get all -n claimx

# Backend health
curl -s http://$(kubectl get svc claimx-backend -n claimx -o jsonpath='{.spec.clusterIP}'):8000/health | jq

# DB connection count
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "SELECT count(*), state FROM pg_stat_activity GROUP BY state;"

# Rollback deployment
kubectl rollout undo deployment/claimx-backend -n claimx

# Scale up immediately
kubectl scale deployment claimx-backend -n claimx --replicas=6

# Emergency pod exec
kubectl exec -it $(kubectl get pod -l app=claimx-backend -n claimx -o jsonpath='{.items[0].metadata.name}') -n claimx -- /bin/sh

# Check Vault connectivity
kubectl exec -it deploy/claimx-backend -n claimx -- \
  curl -s ${VAULT_ADDR}/v1/sys/health | jq '{initialized,sealed,standby}'
```

---

## Post-Incident Template

```markdown
## Incident Report: [SHORT TITLE]

**Date:** YYYY-MM-DD
**Duration:** X hours Y minutes
**Severity:** P0/P1/P2
**On-call:** [Name]

### Timeline
- HH:MM — Alert fired
- HH:MM — On-call acknowledged
- HH:MM — Root cause identified
- HH:MM — Mitigation applied
- HH:MM — Service restored

### Root Cause
[One paragraph describing what actually caused the incident]

### Impact
- Users affected: ~N
- Claims delayed: N
- Data loss: None / X records

### What went well
- [Things that worked]

### What could be improved
- [Process or technical gaps]

### Action items
- [ ] [Owner] Specific fix by YYYY-MM-DD
- [ ] [Owner] Monitoring improvement by YYYY-MM-DD
```
