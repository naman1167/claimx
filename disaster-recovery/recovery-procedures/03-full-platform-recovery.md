# Procedure 03: Full Platform Recovery (Regional DR Failover)

**Last Updated:** June 2026
**Owner:** Platform Engineering Team
**Applies To:** Complete ClaimX platform — all services, database, infrastructure
**Severity:** P0 — Requires CTO approval

---

## Overview

This procedure covers full disaster recovery failover when the primary AWS region
(ap-south-1 / Mumbai) is completely unavailable. The DR region is ap-southeast-1
(Singapore).

**RTO Target:** 4 hours
**RPO Target:** 1 hour

> ⚠️ **Only execute this procedure when ALL of the following are true:**
> - AWS Service Health Dashboard confirms regional incident
> - Multiple Availability Zones in ap-south-1 are unavailable
> - Outage has lasted > 30 minutes with no AWS recovery ETA
> - CTO has explicitly approved the failover

---

## Prerequisites (Must Be Configured BEFORE Disaster)

| Requirement | Status | Owner |
|-------------|--------|-------|
| S3 Cross-Region Replication enabled | ☐ | DevOps |
| RDS snapshots shared to DR region | ☐ | DevOps |
| ECR images pushed to DR region in CI | ☐ | DevOps |
| Terraform DR workspace configured | ☐ | DevOps |
| Route53 health checks with failover | ☐ | DevOps |
| Vault unsealed in DR region | ☐ | Security |
| DR runbook rehearsed (last 90 days) | ☐ | All |

---

## Phase 1 — Confirm & Communicate (T+0 to T+15)

### 1.1 Confirm Regional Outage

```bash
# Check AWS Service Health Dashboard
open https://health.aws.amazon.com/health/status

# Verify from outside the VPC
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" https://api.claimx.com/health

# Check if other ap-south-1 services are affected
aws ec2 describe-availability-zones \
  --region ap-south-1 \
  --query 'AvailabilityZones[*].{AZ:ZoneName,State:State}'
```

### 1.2 Send Initial Communication

```
TEMPLATE — Send to: #incident-channel, stakeholders, management

Subject: [P0 INCIDENT] ClaimX Service Disruption — AWS Regional Issue

ClaimX is experiencing a complete service disruption due to an AWS ap-south-1
regional incident. Our disaster recovery plan has been activated.

Status: Activating DR failover to ap-southeast-1 (Singapore)
ETA for service restoration: 4 hours
Next update: 30 minutes

Impact: All claims processing is currently unavailable.
```

### 1.3 Start Incident Timer

Record all timestamps in the RTO/RPO tracking table at the bottom of this document.

---

## Phase 2 — Restore Infrastructure (T+15 to T+90)

### 2.1 Provision VPC + Networking in DR Region

```bash
cd terraform

# Switch to DR workspace
terraform workspace select dr 2>/dev/null || terraform workspace new dr

# Apply networking first
terraform apply \
  -var-file="environments/dr.tfvars" \
  -var="aws_region=ap-southeast-1" \
  --target=module.vpc \
  --target=module.security_groups \
  --target=module.iam \
  --auto-approve

echo "✅ VPC, Security Groups, and IAM provisioned in DR region"
```

### 2.2 Provision EKS Cluster

```bash
# EKS cluster creation takes ~15 minutes
terraform apply \
  -var-file="environments/dr.tfvars" \
  -var="aws_region=ap-southeast-1" \
  --target=module.eks \
  --auto-approve

# Update kubeconfig
aws eks update-kubeconfig \
  --name claimx-dr-eks \
  --region ap-southeast-1 \
  --alias claimx-dr

kubectl config use-context claimx-dr
kubectl get nodes

echo "✅ EKS cluster ready in DR region"
```

### 2.3 Restore Database

```bash
# Find latest snapshot in DR region
aws rds describe-db-snapshots \
  --db-instance-identifier claimx-production \
  --snapshot-type manual \
  --region ap-southeast-1 \
  --query 'sort_by(DBSnapshots, &SnapshotCreateTime)[-1].{ID:DBSnapshotIdentifier,Time:SnapshotCreateTime}'

# Restore from snapshot
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier claimx-dr-db \
  --db-snapshot-identifier "SNAPSHOT_ID_FROM_ABOVE" \
  --db-instance-class db.t3.medium \
  --no-publicly-accessible \
  --vpc-security-group-ids "DR_SG_ID" \
  --db-subnet-group-name "claimx-dr-db-subnet" \
  --region ap-southeast-1

# Wait (~15-30 min)
aws rds wait db-instance-available \
  --db-instance-identifier claimx-dr-db \
  --region ap-southeast-1

DR_DB_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier claimx-dr-db \
  --region ap-southeast-1 \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text)

echo "✅ Database restored: ${DR_DB_ENDPOINT}"
```

### 2.4 Apply Latest S3 Backup (if snapshot RPO insufficient)

```bash
# Check if S3 cross-region replication has latest backup
aws s3 ls s3://claimx-backup-prod-dr/daily/ \
  --region ap-southeast-1 \
  | sort -r | head -5

# If backup is newer than snapshot, restore it on top
DB_HOST="${DR_DB_ENDPOINT}" \
DB_NAME="claimx_db" \
DB_USER="claimx_user" \
DB_PASSWORD="${DB_PASSWORD}" \
S3_BACKUP_BUCKET="claimx-backup-prod-dr" \
AWS_REGION="ap-southeast-1" \
  ./backup/scripts/postgres-restore.sh --latest daily
```

---

## Phase 3 — Deploy Application (T+90 to T+120)

### 3.1 Create Kubernetes Resources

```bash
# Create namespace
kubectl apply -f kubernetes/base/namespace.yaml

# Create secrets pointing to DR database
kubectl create secret generic claimx-secrets \
  --from-literal=DB_HOST="${DR_DB_ENDPOINT}" \
  --from-literal=DB_PASSWORD="${DB_PASSWORD}" \
  --from-literal=SECRET_KEY="${SECRET_KEY}" \
  --from-literal=ADMIN_EMAIL="admin@claimx.com" \
  --from-literal=ADMIN_PASSWORD="${ADMIN_PASSWORD}" \
  -n claimx --dry-run=client -o yaml | kubectl apply -f -

# Apply ConfigMaps
kubectl apply -f kubernetes/base/configmaps.yaml

# Deploy application
kubectl apply -f kubernetes/base/backend-deployment.yaml
kubectl apply -f kubernetes/base/frontend-deployment.yaml
kubectl apply -f kubernetes/base/postgres-deployment.yaml
kubectl apply -f kubernetes/base/services.yaml
kubectl apply -f kubernetes/base/ingress.yaml
kubectl apply -f kubernetes/base/network-policy.yaml

# Wait for rollout
kubectl rollout status deployment/claimx-backend -n claimx --timeout=300s
kubectl rollout status deployment/claimx-frontend -n claimx --timeout=300s

echo "✅ Application deployed in DR region"
```

### 3.2 Verify Application Health

```bash
# Check all pods
kubectl get pods -n claimx

# Test health endpoints
kubectl exec -it deploy/claimx-backend -n claimx -- \
  curl -s http://localhost:8000/health

# Test database connectivity
kubectl exec -it deploy/claimx-backend -n claimx -- \
  python -c "
import asyncio, asyncpg, os
async def test():
    conn = await asyncpg.connect(dsn=os.environ['DATABASE_URL'])
    count = await conn.fetchval('SELECT count(*) FROM users')
    print(f'Connected! Users: {count}')
asyncio.run(test())
"
```

---

## Phase 4 — DNS Failover (T+120 to T+150)

### 4.1 Get DR Load Balancer Endpoint

```bash
DR_ALB=$(kubectl get ingress claimx-ingress -n claimx \
  -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')

echo "DR ALB: ${DR_ALB}"
```

### 4.2 Update Route53 DNS

```bash
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones \
  --query 'HostedZones[?Name==`claimx.com.`].Id' \
  --output text | cut -d/ -f3)

# Update API endpoint
aws route53 change-resource-record-sets \
  --hosted-zone-id "${HOSTED_ZONE_ID}" \
  --change-batch "{
    \"Changes\": [{
      \"Action\": \"UPSERT\",
      \"ResourceRecordSet\": {
        \"Name\": \"api.claimx.com\",
        \"Type\": \"CNAME\",
        \"TTL\": 60,
        \"ResourceRecords\": [{\"Value\": \"${DR_ALB}\"}]
      }
    }]
  }"

# Update frontend endpoint
aws route53 change-resource-record-sets \
  --hosted-zone-id "${HOSTED_ZONE_ID}" \
  --change-batch "{
    \"Changes\": [{
      \"Action\": \"UPSERT\",
      \"ResourceRecordSet\": {
        \"Name\": \"claimx.com\",
        \"Type\": \"CNAME\",
        \"TTL\": 60,
        \"ResourceRecords\": [{\"Value\": \"${DR_ALB}\"}]
      }
    }]
  }"

echo "✅ DNS updated. Propagation: ~1-2 minutes (TTL=60s)"

# Verify DNS
sleep 90
nslookup api.claimx.com
curl -s https://api.claimx.com/health
```

---

## Phase 5 — Validation (T+150 to T+180)

### 5.1 Run Smoke Tests

```bash
# Automated smoke tests
python jenkins/scripts/smoke_tests.py \
  --base-url https://api.claimx.com \
  --retries 5

# Manual verification checklist
echo "
╔══════════════════════════════════════════════════════╗
║  DR VALIDATION CHECKLIST                             ║
╠══════════════════════════════════════════════════════╣
║  [ ] Landing page loads at https://claimx.com        ║
║  [ ] Login works (admin + customer accounts)         ║
║  [ ] Dashboard shows correct data                    ║
║  [ ] Can submit a new test claim                     ║
║  [ ] Can upload documents to a claim                 ║
║  [ ] Officer can review and approve claim            ║
║  [ ] Admin dashboard shows platform metrics          ║
║  [ ] Fraud detection scoring works                   ║
╚══════════════════════════════════════════════════════╝
"
```

### 5.2 Verify Data Integrity

Follow [04-data-integrity-verification.md](./04-data-integrity-verification.md).

### 5.3 Send Recovery Communication

```
TEMPLATE — Send to: #incident-channel, stakeholders, management

Subject: [P0 RESOLVED] ClaimX Service Restored from DR Region

ClaimX service has been fully restored from our disaster recovery region
(ap-southeast-1 / Singapore).

Outage duration: [ACTUAL DURATION]
Data loss: < [ACTUAL RPO] (based on last backup)
RTO achieved: [ACTUAL RTO] vs 4h target

All claims processing is now operational. Claims submitted during the
outage window were not lost.

Next steps: Post-mortem scheduled for [DATE].
```

---

## Phase 6 — Failback (After Primary Recovers)

> Only begin failback after the primary region has been stable for > 2 hours.

See the [Region Failure Runbook](../runbooks/region-failure-runbook.md#phase-5--failback-to-primary-after-primary-region-recovers) for the failback procedure.

---

## RTO / RPO Tracking

Record actual times for every DR activation:

| Milestone | Target | Actual | Notes |
|-----------|--------|--------|-------|
| Outage detected | T+0 | | |
| Outage confirmed | T+5 | | |
| CTO approval | T+10 | | |
| DR decision | T+15 | | |
| Infra provisioned | T+45 | | |
| Database restored | T+75 | | |
| App deployed | T+120 | | |
| DNS failover | T+135 | | |
| Service validated | T+150 | | |
| **Total RTO** | **T+240** | | |
