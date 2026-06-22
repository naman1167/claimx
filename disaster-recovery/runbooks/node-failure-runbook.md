# Runbook: Node Failure Recovery

**RTO Target:** 10 minutes (cluster-autoscaler) / 30 minutes (manual)
**RPO Target:** 0 (pods reschedule, RDS is multi-AZ)
**Severity:** P1 if multiple nodes fail in same AZ

---

## Detection

- `NodeHighCPU` — CPU > 85% for > 5 minutes
- `NodeHighMemory` — Memory > 90% for > 5 minutes
- `DiskSpaceLow` — Disk < 15%
- `DiskSpaceCritical` — Disk < 5% (P0)
- Node disappears from `kubectl get nodes`

---

## Immediate Assessment (< 3 min)

```bash
# Check all nodes
kubectl get nodes -o wide
kubectl top nodes

# Identify failed/degraded node
kubectl describe node <NODE_NAME>

# Check node conditions
kubectl get nodes -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.conditions[-1].type}{"\t"}{.status.conditions[-1].status}{"\n"}{end}'

# Check pods on the failing node
kubectl get pods -n claimx --field-selector spec.nodeName=<NODE_NAME> -o wide
```

---

## Scenario A — Node NotReady (Transient)

AWS EC2 instance may be experiencing a transient network partition.

```bash
# Check AWS console / CloudWatch
aws ec2 describe-instance-status \
  --instance-ids <INSTANCE_ID> \
  --region ap-south-1

# Check if node is being replaced by cluster-autoscaler
kubectl get events -n kube-system | grep -i "node\|autoscal"

# Cordon to prevent new scheduling while diagnosing
kubectl cordon <NODE_NAME>
```

**Wait 5 minutes.** If node recovers:
```bash
kubectl uncordon <NODE_NAME>
kubectl get pods -n claimx  # verify pods rescheduled
```

If node stays NotReady after 5 minutes → proceed to Scenario B.

---

## Scenario B — Node Permanently Failed

```bash
# Drain node (reschedule pods to healthy nodes)
kubectl drain <NODE_NAME> \
  --ignore-daemonsets \
  --delete-emptydir-data \
  --grace-period=60 \
  --timeout=300s

# Delete the node object from cluster
kubectl delete node <NODE_NAME>

# Terminate the EC2 instance (ASG will replace it)
INSTANCE_ID=$(aws ec2 describe-instances \
  --filters "Name=private-dns-name,Values=<NODE_NAME>" \
  --query 'Reservations[0].Instances[0].InstanceId' \
  --output text \
  --region ap-south-1)

aws ec2 terminate-instances \
  --instance-ids "${INSTANCE_ID}" \
  --region ap-south-1

# Verify ASG launches replacement
aws autoscaling describe-auto-scaling-groups \
  --auto-scaling-group-names "claimx-production-eks-node-group" \
  --region ap-south-1 \
  --query 'AutoScalingGroups[0].{Desired:DesiredCapacity,InService:Instances[?LifecycleState==`InService`]|length(@)}'
```

---

## Scenario C — Node Disk Pressure (DiskSpaceLow / DiskSpaceCritical)

```bash
# SSH to node via SSM (no bastion needed — SSM enabled via IAM policy)
aws ssm start-session \
  --target "${INSTANCE_ID}" \
  --region ap-south-1

# On the node:
df -h
du -sh /var/lib/docker/* 2>/dev/null | sort -rh | head -20

# Remove unused Docker images (safe — EKS pulls from ECR)
docker image prune -af
# Remove stopped containers
docker container prune -f
# Remove unused volumes
docker volume prune -f

# If still critical — evict pods gracefully and drain node
# kubectl drain <NODE_NAME> --ignore-daemonsets --delete-emptydir-data
```

**Post-resolution:** File ticket to increase node EBS volume size in Terraform (from 50Gi to 100Gi) if this recurs.

---

## Scenario D — High CPU / Memory (Node Pressure)

```bash
# Find the resource hog
kubectl top pods -n claimx --sort-by=cpu | head -10
kubectl top pods -n claimx --sort-by=memory | head -10

# Check if HPA is responding
kubectl get hpa -n claimx
kubectl describe hpa claimx-backend -n claimx

# Manually trigger scale-up if HPA is slow
kubectl scale deployment claimx-backend -n claimx --replicas=6

# Trigger cluster-autoscaler if not enough nodes
kubectl describe configmap cluster-autoscaler-status -n kube-system
```

---

## Multi-Node Failure (AZ Impact)

If multiple nodes in the same AZ fail simultaneously:

```bash
# Check AZ distribution of remaining nodes
kubectl get nodes -o custom-columns='NAME:.metadata.name,AZ:.metadata.labels.topology\.kubernetes\.io/zone'

# Check if pods spread across AZs (topologySpreadConstraints should handle this)
kubectl get pods -n claimx -o wide

# Force ASG to scale in the unaffected AZ
aws autoscaling set-desired-capacity \
  --auto-scaling-group-name "claimx-production-eks-node-group" \
  --desired-capacity 6 \  # increase from 3 to 6
  --region ap-south-1
```

See [AZ Failure Runbook](./az-failure-runbook.md) if entire AZ is down.

---

## Escalation

| Condition | SLA | Action |
|-----------|-----|--------|
| 1 node failed | P2 | On-call engineer |
| 2+ nodes in same AZ | P1 | Platform lead + Manager |
| Loss of cluster quorum (>50% nodes) | P0 | All hands, CTO alert |

---

## Post-Incident

1. Note instance ID and termination time in incident ticket
2. Check CloudWatch → EC2 → StatusCheckFailed metric for historical pattern
3. If recurring on same instance type: consider switching to different family
4. Update node count in Terraform if capacity was insufficient
