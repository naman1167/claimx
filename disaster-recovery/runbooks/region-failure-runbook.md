# Runbook: AWS Region Failure / Regional Disaster Recovery

**RTO Target:** 4 hours (manual failover to DR region)
**RPO Target:** 1 hour (based on S3 cross-region replication + RDS snapshots)
**Severity:** P0 — complete service outage

> **Note:** Full region failure is extremely rare (AWS SLA 99.99% per service).
> This runbook assumes ap-south-1 (Mumbai) is completely unavailable.
> DR region is ap-southeast-1 (Singapore).

---

## Decision Criteria — When to Declare Regional Failover

Do NOT declare regional DR unless ALL of the following are true:
- [ ] AWS Service Health Dashboard shows regional incident
- [ ] Multiple AZs in ap-south-1 are unavailable
- [ ] Outage has lasted > 30 minutes with no recovery ETA
- [ ] CTO has approved failover

**False positive checks:**
```bash
# Check AWS Service Health
curl -s https://status.aws.amazon.com/data.json | jq '.current[] | select(.service_name | contains("ap-south-1"))'

# Check from a machine outside the VPC
curl -s -o /dev/null -w "%{http_code}" https://api.claimx.com/health
```

---

## Pre-Requisites (Set Up in Advance)

These must be configured BEFORE a disaster:

1. **S3 Cross-Region Replication** — backup bucket replicates to ap-southeast-1
2. **RDS Manual Snapshots** — taken before major deployments, shared to DR region
3. **ECR Cross-Region** — images pushed to ECR in ap-southeast-1 by CI pipeline
4. **Terraform DR workspace** — `terraform workspace select dr` ready in ap-southeast-1
5. **Route53 Health Check** — ALB health check with failover routing policy
6. **DNS TTL** — claimx.com TTL reduced to 60s (normally 300s)

---

## Phase 1 — Confirm Outage and Communicate (0-15 min)

```bash
# 1. Confirm regional outage
open https://health.aws.amazon.com/health/status

# 2. Send initial stakeholder communication
# Template: "We are experiencing a service disruption due to an AWS regional issue.
# Our team is actively working to restore service. ETA: TBD. Updates every 30 min."

# 3. Check DR region health
aws ec2 describe-availability-zones \
  --region ap-southeast-1 \
  --query 'AvailabilityZones[*].{AZ:ZoneName,State:State}'
```

---

## Phase 2 — Restore Infrastructure in DR Region (15-90 min)

### 2a. Restore Database

```bash
# Find latest RDS snapshot shared to DR region
aws rds describe-db-snapshots \
  --db-instance-identifier claimx-production \
  --snapshot-type manual \
  --region ap-southeast-1 \
  --query 'sort_by(DBSnapshots, &SnapshotCreateTime)[-1].{ID:DBSnapshotIdentifier,Time:SnapshotCreateTime}'

# Restore RDS from snapshot in DR region
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier claimx-dr \
  --db-snapshot-identifier "claimx-production-manual-snap-YYYYMMDD" \
  --db-instance-class db.t3.medium \
  --no-publicly-accessible \
  --vpc-security-group-ids "sg-DR_REGION_SG_ID" \
  --db-subnet-group-name "claimx-dr-subnet-group" \
  --region ap-southeast-1

# Wait for DB (takes ~15-30 minutes)
aws rds wait db-instance-available \
  --db-instance-identifier claimx-dr \
  --region ap-southeast-1

DR_DB_ENDPOINT=$(aws rds describe-db-instances \
  --db-instance-identifier claimx-dr \
  --region ap-southeast-1 \
  --query 'DBInstances[0].Endpoint.Address' \
  --output text)

echo "DR Database: ${DR_DB_ENDPOINT}"
```

### 2b. Restore from Latest S3 Backup (if snapshot RPO insufficient)

```bash
# S3 replication should have synced latest backup to ap-southeast-1
aws s3 ls s3://claimx-backup-prod-dr/daily/ \
  --region ap-southeast-1 \
  | sort -r | head -5

# Run restore against DR RDS instance
DB_HOST="${DR_DB_ENDPOINT}" \
DB_NAME="claimx_db" \
S3_BACKUP_BUCKET="claimx-backup-prod-dr" \
AWS_REGION="ap-southeast-1" \
  ./backup/scripts/postgres-restore.sh --latest daily
```

### 2c. Deploy Application to DR Region

```bash
# Switch Terraform to DR region
cd terraform
terraform workspace select dr
# Or if DR workspace doesn't exist:
terraform workspace new dr

# Apply infrastructure (VPC, EKS, ALB already defined in dr.tfvars)
terraform apply \
  -var-file="environments/dr.tfvars" \
  -var="aws_region=ap-southeast-1" \
  --target=module.vpc \
  --target=module.security_groups \
  --target=module.iam \
  --auto-approve

# EKS takes ~15 min
terraform apply \
  -var-file="environments/dr.tfvars" \
  -var="aws_region=ap-southeast-1" \
  --target=module.eks \
  --auto-approve

# Update kubeconfig for DR cluster
aws eks update-kubeconfig \
  --name claimx-dr-eks \
  --region ap-southeast-1 \
  --alias dr

kubectl config use-context dr

# Update secrets to point at DR database
kubectl create secret generic claimx-secrets \
  --from-literal=DB_HOST="${DR_DB_ENDPOINT}" \
  --from-literal=DB_PASSWORD="${DB_PASSWORD}" \
  --from-literal=SECRET_KEY="${SECRET_KEY}" \
  -n claimx --dry-run=client -o yaml | kubectl apply -f -

# Deploy application
kubectl apply -f kubernetes/base/ -n claimx
kubectl rollout status deployment/claimx-backend -n claimx --timeout=300s
kubectl rollout status deployment/claimx-frontend -n claimx --timeout=300s
```

---

## Phase 3 — DNS Failover (90-120 min)

```bash
# Get DR ALB DNS name
DR_ALB=$(kubectl get ingress claimx-ingress -n claimx \
  -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')

# Update Route53 to DR region
# (If health check based failover is configured, this may already be automatic)
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones \
  --query 'HostedZones[?Name==`claimx.com.`].Id' \
  --output text | cut -d/ -f3)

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

echo "DNS updated. Propagation takes 1-2 min (TTL=60s)"

# Verify DNS resolution
sleep 90
nslookup api.claimx.com
curl -s https://api.claimx.com/health
```

---

## Phase 4 — Validation (120-150 min)

```bash
# Run smoke tests against DR endpoint
python jenkins/scripts/smoke_tests.py \
  --base-url https://api.claimx.com \
  --retries 5

# Verify database integrity
kubectl exec -it deploy/claimx-backend -n claimx -- \
  psql "${DATABASE_URL}" -c "
SELECT
  (SELECT count(*) FROM users) AS users,
  (SELECT count(*) FROM claims) AS claims,
  (SELECT count(*) FROM documents) AS documents,
  (SELECT max(created_at) FROM claims) AS latest_claim;"
```

---

## Phase 5 — Failback to Primary (After Primary Region Recovers)

> Only begin failback after primary region has been stable for > 2 hours.

```bash
# 1. Take a fresh backup of DR database (captures changes during failover)
kubectl apply -f backup/schedules/backup-cronjob.yaml  # trigger manual job

# 2. Restore backup to recovered primary
DB_HOST="${PRIMARY_RDS_ENDPOINT}" \
  ./backup/scripts/postgres-restore.sh --latest daily

# 3. Switch DNS back to primary ALB
aws route53 change-resource-record-sets \
  --hosted-zone-id "${HOSTED_ZONE_ID}" \
  --change-batch "{\"Changes\":[{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"api.claimx.com\",\"Type\":\"CNAME\",\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"${PRIMARY_ALB}\"}]}}]}"

# 4. Tear down DR resources (cost management)
kubectl config use-context production
terraform workspace select dr
terraform destroy -var-file="environments/dr.tfvars" --auto-approve
```

---

## Communication Templates

### Initial (T+0)
> **[P0 INCIDENT]** ClaimX is experiencing a service disruption due to AWS ap-south-1 regional issues. We are activating our DR plan. ETA for service restoration: 4 hours. Updates every 30 minutes.

### During Restore (T+60)
> **[P0 UPDATE]** Database restore in progress in DR region (ap-southeast-1). Application infrastructure is being provisioned. Estimated DNS failover: 60 minutes.

### Service Restored
> **[P0 RESOLVED]** ClaimX service has been restored from DR region. All claims submitted during the outage window (HH:MM - HH:MM UTC) are preserved. Data loss: < X minutes.

---

## RTO/RPO Tracking

Record actual times in every incident:

| Milestone | Target | Actual |
|-----------|--------|--------|
| Outage declared | T+0 | |
| DR decision made | T+15 | |
| DB restore started | T+20 | |
| App deployed in DR | T+90 | |
| DNS failover | T+120 | |
| Service validated | T+150 | |
| Full RTO achieved | T+240 | |
