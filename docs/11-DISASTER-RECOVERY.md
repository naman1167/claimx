# ClaimX — Disaster Recovery

## Deliverable #9: Disaster Recovery Documentation

---

## 1. Overview

ClaimX implements a **Pilot Light** DR strategy with multi-region capabilities across AWS.

```
┌─────────────── PRIMARY REGION (Mumbai) ───────────────────┐
│                                                            │
│  ┌──── EKS Cluster ────┐  ┌──── RDS (Primary) ────────┐  │
│  │ Frontend (3 pods)    │  │ PostgreSQL (Multi-AZ)      │  │
│  │ Backend  (3 pods)    │  │ Continuous WAL archiving   │  │
│  │ Monitoring stack     │  │ Automated daily backups    │  │
│  └──────────────────────┘  └───────────┬──────────────┘  │
│                                         │ Replication     │
└─────────────────────────────────────────┼────────────────┘
                                          │
                                          ▼
┌─────────────── DR REGION (Singapore) ─────────────────────┐
│                                                            │
│  ┌──── EKS Cluster ────┐  ┌──── RDS (Read Replica) ───┐  │
│  │ ⏸ Scaled to 0       │  │ Async replication           │  │
│  │ (Pilot Light)       │  │ Promotable to primary       │  │
│  │ Ready to scale up   │  │                              │  │
│  └──────────────────────┘  └─────────────────────────────┘ │
│                                                            │
│  ┌──── S3 Backup ──────┐                                   │
│  │ Cross-region replica │                                   │
│  │ All daily backups    │                                   │
│  └──────────────────────┘                                   │
└────────────────────────────────────────────────────────────┘
```

---

## 2. DR Objectives

| Metric | Target | Description |
|--------|--------|-------------|
| **RTO** (Recovery Time Objective) | 4 hours | Max time to restore service |
| **RPO** (Recovery Point Objective) | 1 hour | Max data loss acceptable |
| **MTTR** (Mean Time to Recovery) | 2 hours | Average recovery time |

---

## 3. DR Scenarios & Runbooks

### 3.1 Database Failure

**Runbook:** `disaster-recovery/runbooks/database-failure-runbook.md`

| Step | Action | Time |
|------|--------|------|
| 1 | Detect: AlertManager fires `DatabaseDown` | 1 min |
| 2 | Assess: Check PostgreSQL logs & status | 5 min |
| 3 | If corrupted: Stop application | 2 min |
| 4 | Restore from latest backup | 30-60 min |
| 5 | Run data verification queries | 10 min |
| 6 | Restart application | 5 min |
| 7 | Verify application health | 5 min |
| 8 | Post-mortem & incident report | — |

### 3.2 EKS Cluster Failure

**Runbook:** `disaster-recovery/runbooks/eks-failure-runbook.md`

| Step | Action | Time |
|------|--------|------|
| 1 | Detect: Node NotReady / API server down | 1 min |
| 2 | Assess: AWS Health Dashboard | 5 min |
| 3 | If partial: Cordon failed nodes, reschedule pods | 10 min |
| 4 | If total: Activate DR region cluster | 15 min |
| 5 | Update DNS to point to DR | 5 min |
| 6 | Promote RDS read replica | 10 min |
| 7 | Scale up DR EKS pods | 5 min |
| 8 | Verify services | 10 min |

### 3.3 Node Failure

**Runbook:** `disaster-recovery/runbooks/node-failure-runbook.md`

| Step | Action |
|------|--------|
| 1 | K8s automatically reschedules pods to healthy nodes |
| 2 | ASG launches replacement node |
| 3 | Verify PDB maintained minimum availability |
| 4 | Monitor for cascading failures |

### 3.4 Pod Failure

**Runbook:** `disaster-recovery/runbooks/pod-failure-runbook.md`

| Step | Action |
|------|--------|
| 1 | K8s detects via health probes |
| 2 | Pod automatically restarted by deployment controller |
| 3 | If CrashLoopBackOff: Check logs, rollback deployment |
| 4 | HPA scales up if needed |

### 3.5 Availability Zone Failure

**Runbook:** `disaster-recovery/runbooks/az-failure-runbook.md`

| Step | Action |
|------|--------|
| 1 | Multi-AZ deployment absorbs AZ loss |
| 2 | Load balancer routes to healthy AZ |
| 3 | RDS fails over to standby (Multi-AZ) |
| 4 | ASG launches nodes in healthy AZ |

### 3.6 Region Failure

**Runbook:** `disaster-recovery/runbooks/region-failure-runbook.md`

| Step | Action | Time |
|------|--------|------|
| 1 | Detect: AWS region outage confirmed | 5 min |
| 2 | Decision: Activate DR region | 5 min |
| 3 | Promote DR RDS replica to primary | 10-15 min |
| 4 | Scale up DR EKS cluster | 10 min |
| 5 | Update Route53 DNS | 5 min |
| 6 | Deploy latest application version | 10 min |
| 7 | Verify all services | 10 min |
| 8 | Monitor for stability | 30 min |
| **Total** | | **~1.5 hours** |

---

## 4. Recovery Procedures

### 4.1 Database Recovery

```bash
# 1. Stop the application
kubectl scale deployment claimx-backend --replicas=0 -n claimx

# 2. Restore from S3 backup
./backup/scripts/postgres-restore.sh --latest

# 3. Verify data integrity
psql -h $PGHOST -U claimx -d claimx -c "SELECT count(*) FROM claims;"
psql -h $PGHOST -U claimx -d claimx -c "SELECT count(*) FROM users;"

# 4. Restart application
kubectl scale deployment claimx-backend --replicas=3 -n claimx

# 5. Verify health
curl -f http://claimx-backend:8000/health
```

### 4.2 Application Recovery

```bash
# 1. Check current deployment status
kubectl get pods -n claimx
kubectl get events -n claimx --sort-by='.lastTimestamp'

# 2. If bad deployment, rollback
kubectl rollout undo deployment/claimx-backend -n claimx
kubectl rollout status deployment/claimx-backend -n claimx

# 3. If image issue, deploy specific version
kubectl set image deployment/claimx-backend backend=<ecr-url>:known-good-tag -n claimx
```

### 4.3 Full DR Failover

```bash
# 1. Switch to DR region
export AWS_DEFAULT_REGION=ap-southeast-1

# 2. Promote RDS read replica
aws rds promote-read-replica --db-instance-identifier claimx-dr-postgres

# 3. Scale up DR EKS
kubectl --context=claimx-dr scale deployment claimx-backend --replicas=3 -n claimx
kubectl --context=claimx-dr scale deployment claimx-frontend --replicas=2 -n claimx

# 4. Update DNS
aws route53 change-resource-record-sets \
  --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch file://dns-failover.json

# 5. Verify
curl -f https://claimx.example.com/api/v1/health
```

---

## 5. Failover Decision Tree

```
                    Alert Received
                         │
                    ┌─────┴──────┐
                    │ Single Pod? │
                    └─────┬──────┘
                   Yes    │    No
                    │     │     │
              Auto-heal   │  ┌──┴──────────┐
                          │  │ Single Node? │
                          │  └──┬──────────┘
                          │  Yes│      No
                          │    │       │
                    ASG replace │  ┌───┴───────┐
                               │  │ Single AZ? │
                               │  └───┬───────┘
                               │  Yes │      No
                               │     │       │
                         Multi-AZ │  ┌──┴────────┐
                         absorbs  │  │ Full Region│
                                  │  └──┬────────┘
                                  │     │
                                  │  ACTIVATE DR
                                  │  (Runbook 3.6)
```

---

## 6. DR Testing

| Test | Frequency | Duration |
|------|-----------|----------|
| Backup restore test | Monthly | 1 hour |
| Pod failure simulation | Weekly | 15 min |
| Node drain test | Monthly | 30 min |
| Full DR failover | Quarterly | 4 hours |
| Chaos engineering | Monthly | 2 hours |

### Testing Commands:

```bash
# Simulate pod failure
kubectl delete pod <pod-name> -n claimx

# Simulate node failure
kubectl drain <node-name> --grace-period=30

# Test backup restore
./backup/scripts/postgres-restore.sh --verify-only --latest

# Chaos engineering (kill random pod)
kubectl get pods -n claimx -o name | shuf -n 1 | xargs kubectl delete -n claimx
```

---

## 7. Communication Plan

| Event | Who to Notify | Channel | SLA |
|-------|--------------|---------|-----|
| Pod restart | On-call engineer | Slack #claimx-alerts | Informational |
| Node failure | DevOps team | Slack #claimx-critical | 15 min |
| AZ outage | DevOps + Management | Slack + Email | 30 min |
| Region failure | Everyone + Stakeholders | Slack + Email + Phone | Immediate |
