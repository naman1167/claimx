# ClaimX — Disaster Recovery Procedures

This directory contains step-by-step recovery procedures for the ClaimX platform.
These procedures complement the operational runbooks in `../runbooks/` and provide
structured, repeatable recovery workflows.

## Directory Structure

```
recovery-procedures/
├── README.md                           ← You are here
├── 01-database-recovery.md             ← PostgreSQL backup & restore procedures
├── 02-application-recovery.md          ← Backend + Frontend service recovery
├── 03-full-platform-recovery.md        ← Full DR failover (end-to-end)
└── 04-data-integrity-verification.md   ← Post-recovery data validation
```

## When to Use

| Document | Use When |
|----------|----------|
| Database Recovery | RDS failure, data corruption, backup restore needed |
| Application Recovery | Pods crashing, deployment rollback, config issues |
| Full Platform Recovery | Region failure, complete infrastructure rebuild |
| Data Integrity Verification | After ANY recovery — verify no data was lost |

## Related Resources

- **Runbooks**: `../runbooks/` — Operational runbooks for specific failure scenarios
- **Backup Scripts**: `../../backup/scripts/` — `postgres-backup.sh`, `postgres-restore.sh`
- **Architecture**: `../architecture/` — DR architecture diagrams
- **Terraform**: `../../terraform/` — Infrastructure as code for rebuilding

## RTO / RPO Targets

| Scenario | RTO | RPO |
|----------|-----|-----|
| RDS Multi-AZ failover | 5 minutes | < 5 minutes |
| Single service recovery | 10 minutes | Zero (stateless) |
| Database restore from backup | 4 hours | 1 hour |
| Full regional DR failover | 4 hours | 1 hour |
