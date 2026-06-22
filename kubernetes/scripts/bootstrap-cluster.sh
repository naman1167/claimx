#!/usr/bin/env bash
###############################################################################
# ClaimX — EKS Cluster Bootstrap Script
#
# Run ONCE after `terraform apply` to install cluster-level components.
# These are not managed by Terraform because they require a running cluster.
#
# Installs:
#   1. NGINX Ingress Controller
#   2. Metrics Server (required for HPA)
#   3. Cluster Autoscaler
#   4. AWS Load Balancer Controller (optional — for direct ALB integration)
#   5. EBS CSI StorageClass
#
# Prerequisites:
#   - terraform apply has completed successfully
#   - kubectl is configured (aws eks update-kubeconfig ...)
#   - helm 3.x is installed
###############################################################################

set -euo pipefail

AWS_REGION="${AWS_REGION:-ap-south-1}"
CLUSTER_NAME="${CLUSTER_NAME:?ERROR: CLUSTER_NAME not set}"
AWS_ACCOUNT_ID="${AWS_ACCOUNT_ID:?ERROR: AWS_ACCOUNT_ID not set}"
ENVIRONMENT="${ENVIRONMENT:-production}"

log()  { echo "[$(date '+%H:%M:%S')] $*"; }
ok()   { echo "[$(date '+%H:%M:%S')] ✓ $*"; }
err()  { echo "[$(date '+%H:%M:%S')] ✗ $*"; exit 1; }

# ── Update kubeconfig ─────────────────────────────────────────────────────────
log "Configuring kubectl for cluster: ${CLUSTER_NAME}"
aws eks update-kubeconfig \
  --region "${AWS_REGION}" \
  --name "${CLUSTER_NAME}"
ok "kubectl configured"

# ── Add Helm repos ────────────────────────────────────────────────────────────
log "Adding Helm repositories..."
helm repo add ingress-nginx  https://kubernetes.github.io/ingress-nginx
helm repo add metrics-server https://kubernetes-sigs.github.io/metrics-server
helm repo add autoscaler     https://kubernetes.github.io/autoscaler
helm repo update
ok "Helm repos updated"

# ── NGINX Ingress Controller ──────────────────────────────────────────────────
log "Installing NGINX Ingress Controller..."
helm upgrade --install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx \
  --create-namespace \
  --version "4.10.0" \
  --set controller.replicaCount=2 \
  --set controller.nodeSelector."kubernetes.io/os"=linux \
  --set controller.admissionWebhooks.patch.nodeSelector."kubernetes.io/os"=linux \
  --set controller.service.type=NodePort \
  --set controller.service.nodePorts.http=30080 \
  --set controller.service.nodePorts.https=30443 \
  --set controller.config.use-forwarded-headers="true" \
  --set controller.config.compute-full-forwarded-for="true" \
  --set controller.config.use-proxy-protocol="false" \
  --set controller.metrics.enabled=true \
  --set controller.podAnnotations."prometheus.io/scrape"="true" \
  --set controller.podAnnotations."prometheus.io/port"="10254" \
  --wait
ok "NGINX Ingress Controller installed"

# ── Metrics Server ────────────────────────────────────────────────────────────
log "Installing Metrics Server (required for HPA)..."
helm upgrade --install metrics-server metrics-server/metrics-server \
  --namespace kube-system \
  --version "3.12.0" \
  --set args[0]="--kubelet-preferred-address-types=InternalIP" \
  --set args[1]="--kubelet-insecure-tls" \
  --wait
ok "Metrics Server installed"

# Verify metrics server is collecting data
log "Waiting for metrics server to collect node metrics (30s)..."
sleep 30
kubectl top nodes && ok "Metrics server is working" || warn "Metrics not yet available — wait another minute"

# ── Cluster Autoscaler ────────────────────────────────────────────────────────
log "Installing Cluster Autoscaler..."
helm upgrade --install cluster-autoscaler autoscaler/cluster-autoscaler \
  --namespace kube-system \
  --version "9.35.0" \
  --set autoDiscovery.clusterName="${CLUSTER_NAME}" \
  --set awsRegion="${AWS_REGION}" \
  --set rbac.serviceAccount.annotations."eks.amazonaws.com/role-arn"="arn:aws:iam::${AWS_ACCOUNT_ID}:role/claimx-${ENVIRONMENT}-eks-node-role" \
  --set extraArgs.balance-similar-node-groups=true \
  --set extraArgs.skip-nodes-with-local-storage=false \
  --set extraArgs.expander=least-waste \
  --set extraArgs.scale-down-delay-after-add=5m \
  --set extraArgs.scale-down-unneeded-time=10m \
  --set extraArgs.max-node-provision-time=15m \
  --wait
ok "Cluster Autoscaler installed"

# ── EBS CSI StorageClass ───────────────────────────────────────────────────────
log "Creating EBS gp3 StorageClass..."
kubectl apply -f - <<EOF
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: gp3
  annotations:
    storageclass.kubernetes.io/is-default-class: "true"
provisioner: ebs.csi.aws.com
volumeBindingMode: WaitForFirstConsumer
reclaimPolicy: Retain
allowVolumeExpansion: true
parameters:
  type: gp3
  iops: "3000"
  throughput: "125"
  encrypted: "true"
EOF
ok "gp3 StorageClass created"

# Mark old gp2 as non-default
kubectl patch storageclass gp2 \
  -p '{"metadata": {"annotations":{"storageclass.kubernetes.io/is-default-class":"false"}}}' \
  2>/dev/null || true
ok "gp2 StorageClass demoted"

# ── Deploy ClaimX Namespace and Base Resources ────────────────────────────────
log "Applying ClaimX base Kubernetes manifests..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
K8S_DIR="$(dirname "${SCRIPT_DIR}")"

kubectl apply -f "${K8S_DIR}/base/namespace.yaml"
kubectl apply -f "${K8S_DIR}/base/secrets.yaml"
kubectl apply -f "${K8S_DIR}/base/configmaps.yaml"
kubectl apply -f "${K8S_DIR}/base/postgres-deployment.yaml"

# Wait for DB before starting app
log "Waiting for PostgreSQL pod to be ready..."
kubectl wait --for=condition=ready pod \
  -l app=claimx-postgres \
  -n claimx \
  --timeout=120s

kubectl apply -f "${K8S_DIR}/base/backend-deployment.yaml"
kubectl apply -f "${K8S_DIR}/base/frontend-deployment.yaml"
kubectl apply -f "${K8S_DIR}/base/services.yaml"
kubectl apply -f "${K8S_DIR}/base/ingress.yaml"
kubectl apply -f "${K8S_DIR}/base/network-policy.yaml"
kubectl apply -f "${K8S_DIR}/base/poddisruptionbudget.yaml"
kubectl apply -f "${K8S_DIR}/autoscaling/hpa.yaml"

ok "ClaimX manifests applied"

# ── Final verification ────────────────────────────────────────────────────────
log "Waiting for all ClaimX pods to be ready..."
kubectl wait --for=condition=ready pod \
  -l "app.kubernetes.io/name=claimx" \
  -n claimx \
  --timeout=300s

echo ""
ok "=== Cluster Bootstrap Complete ==="
echo ""
kubectl get all -n claimx
echo ""
log "Next steps:"
log "  1. Update kubernetes/base/ingress.yaml with your actual domain"
log "  2. Update kubernetes/base/secrets.yaml with real database credentials"
log "  3. Update Deployment image references with your ECR URLs"
log "  4. Run: ./scripts/deploy.sh all <IMAGE_TAG>"
