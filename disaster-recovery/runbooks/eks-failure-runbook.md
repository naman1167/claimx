# Runbook: EKS Cluster Failure Recovery

**RTO Target:** 30 minutes (control plane issue) / 2 hours (full cluster rebuild)
**RPO Target:** 0 (stateless workloads) / 1 hour (database data)
**Severity:** P0

---

## Scenario A — EKS Control Plane Degraded

The EKS managed control plane is an AWS-managed service. AWS SLA covers control plane availability.

```bash
# Check control plane status
aws eks describe-cluster \
  --name claimx-production-eks \
  --region ap-south-1 \
  --query 'cluster.{Status:status,Version:version,Endpoint:endpoint}'

# Check API server connectivity
kubectl cluster-info
kubectl get nodes --timeout=30s

# Check AWS Health for EKS service
aws health describe-events \
  --filter '{"services":["EKS"],"regions":["ap-south-1"],"eventStatusCodes":["open","upcoming"]}' \
  --region us-east-1  # health API is global, in us-east-1
```

**If control plane is down but nodes are healthy:**
- Worker nodes will continue serving existing pods (kubelet is standalone)
- New pods cannot be scheduled until control plane recovers
- RDS is unaffected — backend pods continue processing requests
- **Wait for AWS to restore the control plane.** EKS SLA: 99.95%

---

## Scenario B — All Nodes Drained / Cluster Empty

```bash
# Get cluster configuration
aws eks describe-nodegroup \
  --cluster-name claimx-production-eks \
  --nodegroup-name claimx-production-eks-nodes \
  --region ap-south-1

# Force ASG to scale up immediately
ASG_NAME=$(aws autoscaling describe-auto-scaling-groups \
  --region ap-south-1 \
  --query 'AutoScalingGroups[?contains(Tags[?Key==`eks:nodegroup-name`].Value, `claimx-production-eks-nodes`)].AutoScalingGroupName' \
  --output text)

aws autoscaling set-desired-capacity \
  --auto-scaling-group-name "${ASG_NAME}" \
  --desired-capacity 3 \
  --region ap-south-1

# Wait for nodes
kubectl wait --for=condition=Ready node --all --timeout=600s

# Re-apply all manifests
kubectl apply -f kubernetes/base/
kubectl apply -f kubernetes/autoscaling/

# Verify pods start
kubectl rollout status deployment/claimx-backend -n claimx
kubectl rollout status deployment/claimx-frontend -n claimx
```

---

## Scenario C — Full Cluster Rebuild

Use this only if the EKS cluster resource itself is deleted or unrecoverable.

```bash
# 1. Verify Terraform state is intact (S3 backend)
aws s3 ls s3://claimx-terraform-state-prod/production/eks/ \
  --region ap-south-1

# 2. Re-create cluster via Terraform
cd terraform
terraform workspace select production
terraform apply \
  -var-file="environments/production.tfvars" \
  --target=module.eks \
  --auto-approve

# EKS creation takes ~15-20 minutes
# Wait for output
terraform output eks_cluster_endpoint
terraform output eks_cluster_name

# 3. Update kubeconfig
aws eks update-kubeconfig \
  --name claimx-production-eks \
  --region ap-south-1

# 4. Bootstrap the cluster (installs ingress-nginx, metrics-server, etc.)
chmod +x kubernetes/scripts/bootstrap-cluster.sh
./kubernetes/scripts/bootstrap-cluster.sh

# 5. Re-create Vault configuration (if Vault is in-cluster)
# If Vault is external, just re-bind the K8s auth method
VAULT_ADDR="..." VAULT_TOKEN="..." \
  ./vault/integrations/vault-setup.sh

# 6. Deploy application
kubectl apply -f kubernetes/base/
kubectl apply -f kubernetes/autoscaling/

# 7. Verify
kubectl get all -n claimx
kubectl rollout status deployment/claimx-backend -n claimx --timeout=300s
python jenkins/scripts/smoke_tests.py --base-url https://api.claimx.com
```

---

## Scenario D — CoreDNS / Networking Failure

Symptom: pods cannot resolve DNS, inter-pod communication broken.

```bash
# Check CoreDNS
kubectl get pods -n kube-system -l k8s-app=kube-dns
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=50

# Test DNS from a pod
kubectl run -it dns-test --image=busybox --restart=Never --rm \
  -- nslookup kubernetes.default.svc.cluster.local

# Restart CoreDNS
kubectl rollout restart deployment/coredns -n kube-system

# If CNI (vpc-cni) is broken
kubectl get daemonset aws-node -n kube-system
kubectl rollout restart daemonset/aws-node -n kube-system

# Check EKS add-on status
aws eks describe-addon \
  --cluster-name claimx-production-eks \
  --addon-name vpc-cni \
  --region ap-south-1 \
  --query 'addon.status'
```

---

## Post-Incident

1. If cluster had to be rebuilt: review why Terraform state was insufficient to prevent manual steps
2. Check if PodDisruptionBudgets held during any drain operations
3. Document actual RTO vs 2-hour target
4. If control plane issue: open AWS Support ticket for root cause
