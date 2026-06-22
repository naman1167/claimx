# Procedure 02: Application Recovery

**Last Updated:** June 2026
**Owner:** Platform Engineering Team
**Applies To:** ClaimX Backend (FastAPI) + Frontend (React) services

---

## Prerequisites

- [ ] `kubectl` access to ClaimX EKS cluster
- [ ] Access to ECR container registry
- [ ] Helm installed (for Ingress Controller recovery)
- [ ] Jenkins access (for re-triggering deployments)

---

## Procedure A — Single Service Crash / Pod Restart

**When:** Individual pods are crash-looping or unresponsive.

**RTO:** 2-5 minutes | **RPO:** Zero (stateless services)

### Step 1: Diagnose the Issue

```bash
# Check pod status
kubectl get pods -n claimx -o wide

# Check recent events
kubectl get events -n claimx --sort-by='.lastTimestamp' | tail -20

# Check crash logs
kubectl logs -l app=claimx-backend -n claimx --previous --tail=50
kubectl logs -l app=claimx-frontend -n claimx --previous --tail=50

# Check resource usage
kubectl top pods -n claimx
```

### Step 2: Quick Restart

```bash
# Rolling restart (zero-downtime if multiple replicas)
kubectl rollout restart deployment/claimx-backend -n claimx
kubectl rollout status deployment/claimx-backend -n claimx --timeout=120s

# For frontend
kubectl rollout restart deployment/claimx-frontend -n claimx
kubectl rollout status deployment/claimx-frontend -n claimx --timeout=120s
```

### Step 3: Verify Recovery

```bash
# Check health endpoint
kubectl exec -it deploy/claimx-backend -n claimx -- \
  curl -s http://localhost:8000/health | python -m json.tool

# Check all pods running
kubectl get pods -n claimx
```

---

## Procedure B — Deployment Rollback

**When:** A bad deployment was pushed and services are broken.

**RTO:** 5-10 minutes | **RPO:** Zero

### Step 1: Check Rollout History

```bash
# View revision history
kubectl rollout history deployment/claimx-backend -n claimx

# View specific revision details
kubectl rollout history deployment/claimx-backend -n claimx --revision=3
```

### Step 2: Rollback to Previous Version

```bash
# Rollback to the immediately previous version
kubectl rollout undo deployment/claimx-backend -n claimx

# Or rollback to a specific revision
kubectl rollout undo deployment/claimx-backend -n claimx --to-revision=3

# Monitor rollback
kubectl rollout status deployment/claimx-backend -n claimx --timeout=120s

# Repeat for frontend if needed
kubectl rollout undo deployment/claimx-frontend -n claimx
kubectl rollout status deployment/claimx-frontend -n claimx --timeout=120s
```

### Step 3: Verify Rollback

```bash
# Check the running image version
kubectl get deployment claimx-backend -n claimx \
  -o jsonpath='{.spec.template.spec.containers[0].image}'

echo ""

kubectl get deployment claimx-frontend -n claimx \
  -o jsonpath='{.spec.template.spec.containers[0].image}'

# Run health checks
curl -s https://api.claimx.com/health
curl -s -o /dev/null -w "%{http_code}" https://claimx.com/
```

---

## Procedure C — Configuration Issues (ConfigMap / Secrets)

**When:** Bad environment variables, wrong database URL, expired secrets.

**RTO:** 5-10 minutes | **RPO:** Zero

### Step 1: Inspect Current Configuration

```bash
# View current ConfigMap
kubectl get configmap claimx-backend-config -n claimx -o yaml

# View current Secrets (base64 encoded)
kubectl get secret claimx-secrets -n claimx -o yaml

# Check environment variables in running pod
kubectl exec -it deploy/claimx-backend -n claimx -- env | sort
```

### Step 2: Fix Configuration

```bash
# Fix a ConfigMap value
kubectl patch configmap claimx-backend-config -n claimx \
  --type=merge \
  -p '{"data":{"ENVIRONMENT":"production","DEBUG":"false"}}'

# Fix a Secret value
kubectl patch secret claimx-secrets -n claimx \
  --type=merge \
  -p '{"data":{"SECRET_KEY":"'$(echo -n "your-new-secret" | base64)'"}}'

# Restart pods to pick up changes
kubectl rollout restart deployment/claimx-backend -n claimx
kubectl rollout status deployment/claimx-backend -n claimx --timeout=120s
```

### Step 3: Restore from Vault (if secrets were compromised)

```bash
# Pull fresh secrets from Vault
export VAULT_ADDR="https://vault.claimx.internal:8200"

DB_PASSWORD=$(vault kv get -field=password secret/claimx/database)
SECRET_KEY=$(vault kv get -field=secret_key secret/claimx/app)
ADMIN_PASSWORD=$(vault kv get -field=admin_password secret/claimx/bootstrap)

# Recreate the secret
kubectl create secret generic claimx-secrets \
  --from-literal=DB_PASSWORD="${DB_PASSWORD}" \
  --from-literal=SECRET_KEY="${SECRET_KEY}" \
  --from-literal=ADMIN_PASSWORD="${ADMIN_PASSWORD}" \
  -n claimx --dry-run=client -o yaml | kubectl apply -f -

kubectl rollout restart deployment/claimx-backend -n claimx
```

---

## Procedure D — Container Image Issues

**When:** Image pull failures, corrupt images, ECR access issues.

**RTO:** 10-15 minutes | **RPO:** Zero

### Step 1: Diagnose Image Issue

```bash
# Check for ImagePullBackOff
kubectl describe pod -l app=claimx-backend -n claimx | grep -A5 "Events:"

# Verify ECR image exists
aws ecr describe-images \
  --repository-name claimx-backend \
  --region ap-south-1 \
  --query 'sort_by(imageDetails, &imagePushedAt)[-3:].{Tag:imageTags[0],Pushed:imagePushedAt,Size:imageSizeInBytes}'
```

### Step 2: Re-authenticate ECR

```bash
# Refresh ECR pull secret
aws ecr get-login-password --region ap-south-1 | \
  kubectl create secret docker-registry ecr-secret \
    --docker-server=$(aws sts get-caller-identity --query Account --output text).dkr.ecr.ap-south-1.amazonaws.com \
    --docker-username=AWS \
    --docker-password=$(aws ecr get-login-password --region ap-south-1) \
    -n claimx --dry-run=client -o yaml | kubectl apply -f -

# Restart to re-pull
kubectl rollout restart deployment/claimx-backend -n claimx
```

### Step 3: Rebuild and Push Image (if image is corrupt)

```bash
# Trigger Jenkins rebuild
# Or manually build and push:
cd backend
docker build -t claimx-backend:recovery .
docker tag claimx-backend:recovery ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/claimx-backend:recovery
docker push ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/claimx-backend:recovery

# Update deployment to use recovery tag
kubectl set image deployment/claimx-backend \
  claimx-backend=ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/claimx-backend:recovery \
  -n claimx
```

---

## Procedure E — Ingress / Networking Issues

**When:** Users can't reach the application, SSL errors, routing issues.

### Step 1: Check Ingress Status

```bash
# Check ingress resource
kubectl get ingress -n claimx
kubectl describe ingress claimx-ingress -n claimx

# Check ingress controller pods
kubectl get pods -n ingress-nginx
kubectl logs -l app.kubernetes.io/name=ingress-nginx -n ingress-nginx --tail=30
```

### Step 2: Check Services

```bash
# Verify services have endpoints
kubectl get endpoints -n claimx

# Test internal connectivity
kubectl exec -it deploy/claimx-frontend -n claimx -- \
  wget -qO- http://claimx-backend:8000/health
```

### Step 3: Restart Ingress Controller (if needed)

```bash
kubectl rollout restart deployment/ingress-nginx-controller -n ingress-nginx
kubectl rollout status deployment/ingress-nginx-controller -n ingress-nginx --timeout=120s
```

---

## Post-Recovery Checklist

After ANY application recovery:

- [ ] Health endpoints return 200 for both backend and frontend
- [ ] Test login flow (admin + customer accounts)
- [ ] Submit a test claim end-to-end
- [ ] Check Grafana application dashboard — no error spikes
- [ ] Check Prometheus alerts — no active critical alerts
- [ ] Verify log shipping to ELK is working
- [ ] Monitor for 30 minutes for any recurrence
- [ ] Update incident timeline
