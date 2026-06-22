# ClaimX — Disaster Recovery Architecture

**Last Updated:** June 2026

---

## Architecture Overview

```
                    ┌─────────────────────────────────────────────────────────┐
                    │                    Route53 (DNS)                        │
                    │         Failover Routing Policy (TTL: 60s)             │
                    └──────────────┬──────────────────────┬──────────────────┘
                                   │                      │
                          Primary  │                      │  DR (Standby)
                                   ▼                      ▼
                    ┌──────────────────────┐  ┌──────────────────────┐
                    │   ap-south-1         │  │   ap-southeast-1     │
                    │   (Mumbai)           │  │   (Singapore)        │
                    │                      │  │                      │
                    │  ┌────────────────┐  │  │  ┌────────────────┐  │
                    │  │  ALB (443)     │  │  │  │  ALB (443)     │  │
                    │  └───────┬────────┘  │  │  └───────┬────────┘  │
                    │          │           │  │          │           │
                    │  ┌───────▼────────┐  │  │  ┌───────▼────────┐  │
                    │  │  EKS Cluster   │  │  │  │  EKS Cluster   │  │
                    │  │                │  │  │  │  (Cold Standby) │  │
                    │  │  ┌──────────┐  │  │  │  │                │  │
                    │  │  │ Backend  │  │  │  │  │  Provisioned   │  │
                    │  │  │ Frontend │  │  │  │  │  via Terraform │  │
                    │  │  │ Nginx    │  │  │  │  │  on failover   │  │
                    │  │  └──────────┘  │  │  │  │                │  │
                    │  └───────┬────────┘  │  │  └───────┬────────┘  │
                    │          │           │  │          │           │
                    │  ┌───────▼────────┐  │  │  ┌───────▼────────┐  │
                    │  │  RDS Postgres  │──┼──┼─▶│  RDS (Snapshot) │  │
                    │  │  Multi-AZ      │  │  │  │  Restored on   │  │
                    │  │  (Primary)     │  │  │  │  failover       │  │
                    │  └────────────────┘  │  │  └────────────────┘  │
                    │                      │  │                      │
                    │  ┌────────────────┐  │  │  ┌────────────────┐  │
                    │  │  S3 Backups    │──┼──┼─▶│  S3 Backups    │  │
                    │  │  (Source)      │  │  │  │  (Replica)     │  │
                    │  └────────────────┘  │  │  └────────────────┘  │
                    │                      │  │                      │
                    │  ┌────────────────┐  │  │  ┌────────────────┐  │
                    │  │  ECR Images    │──┼──┼─▶│  ECR Images    │  │
                    │  │  (Primary)     │  │  │  │  (Replicated)  │  │
                    │  └────────────────┘  │  │  └────────────────┘  │
                    └──────────────────────┘  └──────────────────────┘
                                   │                      │
                                   │    Cross-Region      │
                                   │◀───Replication──────▶│
```

---

## DR Strategy: Pilot Light

ClaimX uses the **Pilot Light** DR strategy where:

1. **Always Running:** S3 cross-region replication, ECR image syncing, RDS snapshots
2. **Provisioned on Failover:** EKS cluster, application deployments, ALB
3. **Cold Standby:** DR infrastructure is defined in Terraform but NOT provisioned until needed

### Why Pilot Light?

| Strategy | Cost | RTO | ClaimX Choice |
|----------|------|-----|---------------|
| Backup & Restore | $ | 4-8h | ✗ Too slow |
| **Pilot Light** | $$ | **2-4h** | **✓ Selected** |
| Warm Standby | $$$ | 15-30m | ✗ Too expensive |
| Multi-site Active-Active | $$$$ | ~0 | ✗ Overkill |

---

## Recovery Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| **RTO** (Recovery Time Objective) | 4 hours | Time from outage declaration to service restored |
| **RPO** (Recovery Point Objective) | 1 hour | Maximum acceptable data loss |
| **MTTR** (Mean Time to Recovery) | 2 hours | Average actual recovery time |

---

## Data Replication

### Database (PostgreSQL / RDS)

```
Primary Region (ap-south-1)              DR Region (ap-southeast-1)
┌─────────────────────┐                  ┌─────────────────────┐
│  RDS Multi-AZ       │                  │                     │
│  ┌───────┐ ┌──────┐ │   Manual         │  ┌───────────────┐  │
│  │Primary│ │Stanby│ │   Snapshots       │  │ Shared        │  │
│  │  AZ-a │ │ AZ-b │ │ ──(daily)──────▶ │  │ Snapshots     │  │
│  └───────┘ └──────┘ │                  │  └───────────────┘  │
│         │           │                  │                     │
│     Auto-failover   │                  │  Restored on        │
│     (< 5 min)       │                  │  DR activation      │
└─────────────────────┘                  └─────────────────────┘
```

### S3 Backups

- **Replication:** Cross-Region Replication (CRR) enabled
- **Source:** `s3://claimx-backup-prod` (ap-south-1)
- **Destination:** `s3://claimx-backup-prod-dr` (ap-southeast-1)
- **Lag:** < 15 minutes for most objects

### Container Images (ECR)

- Jenkins CI pipeline pushes images to ECR in **both** regions
- DR region ECR always has the latest production images

---

## Failover Decision Tree

```
  Service Disruption Detected
            │
            ▼
  ┌─── Single AZ? ──────────────┐
  │                              │
  YES                            NO
  │                              │
  ▼                              ▼
  K8s auto-heals            Multiple AZs affected?
  (pods reschedule)              │
  │                         ┌────┴────┐
  ▼                         YES       NO
  Wait 10 min               │         │
  │                         ▼         ▼
  ▼                   Check AWS    Single service
  Resolved?           Health        issue → Restart
  YES → Done          Dashboard
  NO  → Escalate           │
                            ▼
                      Regional outage
                      confirmed?
                            │
                       ┌────┴────┐
                       YES       NO
                       │         │
                       ▼         ▼
                  CTO approves   Wait + Monitor
                  DR failover
                       │
                       ▼
                  Execute DR
                  Procedure 03
```

---

## Infrastructure Components in DR

| Component | Primary | DR | Replication Method |
|-----------|---------|----|--------------------|
| VPC + Subnets | Running | Terraform-defined | `terraform apply` on failover |
| EKS Cluster | Running | Terraform-defined | `terraform apply` on failover |
| RDS PostgreSQL | Multi-AZ, running | Snapshot shared | Restore from snapshot |
| S3 Backups | Running | CRR replica | Automatic CRR |
| ECR Images | Running | Pushed by CI | Jenkins pipeline |
| ALB | Running | Created by K8s Ingress | Auto on EKS deploy |
| Route53 | Active | Failover record | Manual CNAME update |
| Vault | Running | Separate instance | Manual unseal |
| Monitoring | Running | Redeployed | `kubectl apply` |

---

## Cost Optimization

DR costs are minimized because infrastructure is only provisioned during an actual event:

| Resource | Monthly Cost (Standby) | Cost During DR |
|----------|----------------------|----------------|
| S3 CRR | ~$5 | Same |
| ECR (DR) | ~$2 | Same |
| RDS Snapshots | ~$10 | +$50/month (running instance) |
| EKS Cluster | $0 | +$73/month |
| EC2 Nodes | $0 | +$200/month (3 nodes) |
| ALB | $0 | +$20/month |
| **Total** | **~$17/month** | **~$350/month** |

---

## DR Testing Schedule

| Test Type | Frequency | Last Tested | Next Due |
|-----------|-----------|-------------|----------|
| Backup restore (S3 → new RDS) | Quarterly | - | - |
| PITR restore | Quarterly | - | - |
| Full DR failover (tabletop) | Semi-annually | - | - |
| Full DR failover (live) | Annually | - | - |
| DNS failover | Quarterly | - | - |

---

## Related Documents

- [Database Recovery Procedure](../recovery-procedures/01-database-recovery.md)
- [Application Recovery Procedure](../recovery-procedures/02-application-recovery.md)
- [Full Platform Recovery Procedure](../recovery-procedures/03-full-platform-recovery.md)
- [Data Integrity Verification](../recovery-procedures/04-data-integrity-verification.md)
- [Region Failure Runbook](../runbooks/region-failure-runbook.md)
- [Database Failure Runbook](../runbooks/database-failure-runbook.md)
