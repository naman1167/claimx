# Runbook: Pod Failure Recovery

**RTO Target:** 5 minutes (self-healing) / 15 minutes (manual intervention)
**RPO Target:** 0 (stateless pods, no data loss)
**Severity:** P2 (degraded) → P1 if all replicas fail

---

## Detection

Alerts that trigger this runbook:
- `PodNotReady` — pod in NotReady state > 5 minutes
- `CrashLooping` — pod restart count > 3 in 15 minutes
- `ReplicasMismatch` — desired != ready replicas > 5 minutes

Slack: `#claimx-alerts` | PagerDuty: `ClaimX-Platform` service

---

## Immediate Assessment (< 2 min)

```bash
# 1. Check overall pod health
kubectl get pods -n claimx -o wide

# 2. Identify the failing pod
kubectl get pods -n claimx --field-selector=status.phase!=Running

# 3. Check events for root cause
kubectl describe pod <POD_NAME> -n claimx | tail -40

# 4. Check recent logs
kubectl logs <POD_NAME> -n claimx --previous --tail=100
kubectl logs <POD_NAME> -n claimx --tail=100

# 5. Check if it's OOMKilled
kubectl get pod <POD_NAME> -n claimx -o jsonpath='{.status.containerStatuses[*].lastState.terminated.reason}'
```

---

## Scenario A — CrashLoopBackOff

**Cause:** Application startup failure (config, DB connectivity, code bug)

```bash
# Check application error
kubectl logs <POD_NAME> -n claimx --previous | grep -E "ERROR|FATAL|Exception" | tail -20

# Check if DB is reachable from the pod
kubectl exec -it <HEALTHY_POD> -n claimx -- python -c "
import asyncio, asyncpg
async def check():
    conn = await asyncpg.connect(dsn='$DATABASE_URL')
    print('DB OK:', await conn.fetchval('SELECT version()'))
asyncio.run(check())
"

# Check ConfigMap/Secret are correct
kubectl get configmap claimx-backend-config -n claimx -o yaml
kubectl get secret claimx-secrets -n claimx -o yaml | grep -v "  [a-z].*: " | head -20
```

**Resolution:**
1. If DB connectivity — check `NodeFailure` or `DatabaseFailure` runbooks
2. If config error — update ConfigMap, rolling restart:
   ```bash
   kubectl rollout restart deployment/claimx-backend -n claimx
   kubectl rollout status deployment/claimx-backend -n claimx
   ```
3. If code bug — rollback:
   ```bash
   kubectl rollout undo deployment/claimx-backend -n claimx
   kubectl rollout status deployment/claimx-backend -n claimx
   ```

---

## Scenario B — OOMKilled

**Cause:** Pod exceeded memory limit

```bash
# Confirm OOM
kubectl describe pod <POD_NAME> -n claimx | grep -A5 "Last State"
# Should show: Reason: OOMKilled

# Check current memory usage across all pods
kubectl top pods -n claimx

# Check HPA to see if it's scaling
kubectl get hpa -n claimx
kubectl describe hpa claimx-backend -n claimx
```

**Resolution (temporary — until root cause is fixed):**
```bash
# Increase memory limit (edit deployment)
kubectl edit deployment claimx-backend -n claimx
# Change: resources.limits.memory from 512Mi to 1Gi

# Or patch directly
kubectl patch deployment claimx-backend -n claimx \
  --type=json \
  -p='[{"op":"replace","path":"/spec/template/spec/containers/0/resources/limits/memory","value":"1Gi"}]'
```

**Root cause investigation:**
```bash
# Check VPA recommendations
kubectl get vpa -n claimx -o yaml | grep -A20 "containerRecommendations"

# Profile memory in Grafana:
# Dashboard: ClaimX Application → Pod Memory Usage
# Look for: linear growth (memory leak) vs spike (large payload)
```

---

## Scenario C — Evicted Pod

**Cause:** Node disk/memory pressure

```bash
# Check node pressure
kubectl describe nodes | grep -A5 "Conditions:"

# Check node disk usage
kubectl top nodes

# Check pending pods
kubectl get pods -n claimx | grep Evicted
# Clean up evicted pods
kubectl delete pods -n claimx --field-selector=status.phase=Failed
```

---

## Scenario D — ImagePullBackOff

**Cause:** ECR authentication failed or image tag doesn't exist

```bash
# Check error
kubectl describe pod <POD_NAME> -n claimx | grep -A5 "Failed to pull"

# Verify image exists in ECR
aws ecr describe-images \
  --repository-name claimx-backend \
  --region ap-south-1 \
  --query 'sort_by(imageDetails,&imagePushedAt)[-1].imageTags'

# Check IRSA for ECR pull permissions
kubectl get serviceaccount claimx-backend -n claimx -o yaml
```

---

## Escalation

| Condition | Action |
|-----------|--------|
| Single pod fails, others healthy | Self-healing expected — wait 5 min |
| Multiple pods failing simultaneously | Escalate to P1, engage Platform team |
| All replicas down | P0 — activate incident response, alert CTO |
| Rollback fails | Engage senior engineer + Escalation Manager |

---

## Post-Incident

1. Run `kubectl rollout history deployment/claimx-backend -n claimx`
2. Document root cause in incident ticket
3. If OOM: create Jira ticket for memory optimization
4. If code bug: ensure fix includes test coverage before re-deploy
5. Update this runbook if new scenario discovered
