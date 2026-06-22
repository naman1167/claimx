# Runbook: Availability Zone Failure

**RTO Target:** 10 minutes (automated) / 30 minutes (manual assist)
**RPO Target:** 0 (Multi-AZ design absorbs AZ failures)
**Severity:** P1

---

## Architecture Resilience

ClaimX is designed to survive a single AZ failure with zero manual intervention:

| Component | AZ Resilience |
|-----------|---------------|
| EKS Nodes | Spread across 3 AZs (us-east-1a/b/c) |
| Backend Pods | `topologySpreadConstraints` maxSkew:1 across AZs |
| Frontend Pods | `topologySpreadConstraints` across AZs |
| RDS | Multi-AZ (synchronous standby in different AZ) |
| ALB | Multi-AZ by default |
| NAT Gateway | One per AZ (configured in vpc module) |

If all components work as designed, AZ failure is **transparent to users.**

---

## Assessment

```bash
# Check which AZ is affected
kubectl get nodes -o custom-columns='NAME:.metadata.name,AZ:.metadata.labels.topology\.kubernetes\.io/zone,STATUS:.status.conditions[-1].type'

# Check pod distribution across AZs
kubectl get pods -n claimx -o wide \
  | awk 'NR>1 {print $7}' \
  | sort | uniq -c

# Check if remaining AZs have enough capacity
kubectl top nodes
kubectl get pods -n claimx | grep -v Running

# RDS failover check
aws rds describe-events \
  --source-identifier claimx-production \
  --source-type db-instance \
  --duration 60 \
  --region ap-south-1 \
  --query 'Events[*].Message'
```

---

## Automated Recovery (No Action Required If)

- [ ] Lost AZ had only 1 of 3 nodes (others absorb load)
- [ ] RDS promoted standby in another AZ (< 5 min)
- [ ] ALB stopped routing to failed AZ health checks
- [ ] Cluster-autoscaler provisions replacement node in healthy AZ

Monitor for 10 minutes. If service metrics return to normal → incident is self-resolved.

---

## Manual Intervention If Auto-Recovery Fails

### Force cluster-autoscaler to scale in healthy AZs

```bash
# Check autoscaler status
kubectl describe configmap cluster-autoscaler-status -n kube-system \
  | grep -A20 "ScaleUp"

# If pending pods exist but no scale-up happening
kubectl get pods -n claimx | grep Pending
kubectl describe pod <PENDING_POD> -n claimx | grep -A5 "Events"

# Manually increase node count (bypass autoscaler)
ASG_NAME="claimx-production-eks-node-group-ap-south-1b"  # healthy AZ ASG
aws autoscaling set-desired-capacity \
  --auto-scaling-group-name "${ASG_NAME}" \
  --desired-capacity 3 \
  --region ap-south-1
```

### If RDS Multi-AZ failover didn't happen automatically

```bash
# Force manual failover (only if primary confirmed unhealthy)
aws rds reboot-db-instance \
  --db-instance-identifier claimx-production \
  --force-failover \
  --region ap-south-1

# Wait and restart backend to clear stale DB connections
sleep 120
kubectl rollout restart deployment/claimx-backend -n claimx
```

### If NAT Gateway in failed AZ is blocking egress

```bash
# Check if backend pods can reach external services
kubectl exec -it deploy/claimx-backend -n claimx -- curl -s https://sts.amazonaws.com/ | head -5

# If NAT Gateway issue:
# Terraform will provision NAT per AZ. If one fails, pods in that subnet lose egress.
# Resolution: Terraform apply to recreate NAT in affected AZ
# Or: manually move pods to subnets with working NAT
```

---

## If Multiple AZs Fail (2 of 3)

**Declare P0. Follow [Region Failure Runbook](./region-failure-runbook.md).**

This is extremely rare but EKS cannot maintain quorum with only 1 AZ. The cluster will stop scheduling new pods.

---

## Post-Incident

1. Verify all nodes restored (3 across 3 AZs)
2. Verify pod distribution is balanced again: `kubectl get pods -n claimx -o wide`
3. Check if PDB prevented disruption: `kubectl get pdb -n claimx`
4. File AWS support ticket if AZ failure lasted > 30 minutes
5. Review topologySpreadConstraints are still in place in deployment manifests
