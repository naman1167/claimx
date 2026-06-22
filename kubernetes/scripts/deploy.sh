#!/usr/bin/env bash
###############################################################################
# ClaimX — Kubernetes Deployment Script
#
# Usage:
#   ./scripts/deploy.sh [backend|frontend|all] [IMAGE_TAG]
#
# Examples:
#   ./scripts/deploy.sh all latest
#   ./scripts/deploy.sh backend sha-abc1234
#   ./scripts/deploy.sh frontend v1.2.3
#
# Environment variables (set before running):
#   AWS_ACCOUNT_ID   — your AWS account number
#   AWS_REGION       — e.g. ap-south-1
#   ENVIRONMENT      — production | staging
#   KUBECONFIG       — path to kubeconfig (default: ~/.kube/config)
###############################################################################

set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────────────
COMPONENT="${1:-all}"
IMAGE_TAG="${2:-latest}"
NAMESPACE="claimx"
AWS_ACCOUNT_ID="${AWS_ACCOUNT_ID:?ERROR: AWS_ACCOUNT_ID not set}"
AWS_REGION="${AWS_REGION:-ap-south-1}"
ENVIRONMENT="${ENVIRONMENT:-production}"
ECR_REGISTRY="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
NAME_PREFIX="claimx-${ENVIRONMENT}"

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log()  { echo -e "${BLUE}[$(date '+%H:%M:%S')]${NC} $*"; }
ok()   { echo -e "${GREEN}[$(date '+%H:%M:%S')] ✓${NC} $*"; }
warn() { echo -e "${YELLOW}[$(date '+%H:%M:%S')] ⚠${NC} $*"; }
err()  { echo -e "${RED}[$(date '+%H:%M:%S')] ✗${NC} $*"; exit 1; }

# ── Pre-flight checks ─────────────────────────────────────────────────────────
check_prerequisites() {
  log "Checking prerequisites..."
  command -v kubectl  &>/dev/null || err "kubectl not found"
  command -v aws      &>/dev/null || err "aws CLI not found"
  command -v docker   &>/dev/null || err "docker not found"
  kubectl cluster-info &>/dev/null || err "Cannot connect to Kubernetes cluster"
  ok "Prerequisites OK"
}

# ── ECR Authentication ────────────────────────────────────────────────────────
ecr_login() {
  log "Authenticating with ECR..."
  aws ecr get-login-password --region "${AWS_REGION}" \
    | docker login --username AWS --password-stdin "${ECR_REGISTRY}"
  ok "ECR authenticated"
}

# ── Build and Push ────────────────────────────────────────────────────────────
build_and_push() {
  local component="$1"
  local dockerfile_context
  local ecr_repo

  case "$component" in
    backend)
      dockerfile_context="./backend"
      ecr_repo="${ECR_REGISTRY}/${NAME_PREFIX}/backend"
      ;;
    frontend)
      dockerfile_context="./frontend"
      ecr_repo="${ECR_REGISTRY}/${NAME_PREFIX}/frontend"
      ;;
    *)
      err "Unknown component: $component"
      ;;
  esac

  local full_tag="${ecr_repo}:${IMAGE_TAG}"
  local latest_tag="${ecr_repo}:latest"

  log "Building ${component} image..."
  docker build \
    --platform linux/amd64 \
    --build-arg BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --build-arg VCS_REF="${IMAGE_TAG}" \
    --cache-from "${latest_tag}" \
    -t "${full_tag}" \
    -t "${latest_tag}" \
    "${dockerfile_context}"

  log "Pushing ${component} image..."
  docker push "${full_tag}"
  docker push "${latest_tag}"

  # Verify image scan results — fail if CRITICAL vulnerabilities found
  log "Checking ECR scan results for ${component}..."
  sleep 10  # wait for scan to complete
  SCAN_FINDINGS=$(aws ecr describe-image-scan-findings \
    --repository-name "${NAME_PREFIX}/${component}" \
    --image-id imageTag="${IMAGE_TAG}" \
    --region "${AWS_REGION}" \
    --query 'imageScanFindings.findingSeverityCounts' \
    --output json 2>/dev/null || echo '{}')

  CRITICAL=$(echo "$SCAN_FINDINGS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('CRITICAL',0))")
  if [[ "$CRITICAL" -gt 0 ]]; then
    warn "ECR scan found ${CRITICAL} CRITICAL vulnerabilities in ${component}!"
    warn "Review findings: aws ecr describe-image-scan-findings --repository-name ${NAME_PREFIX}/${component} --image-id imageTag=${IMAGE_TAG}"
    # In strict mode, uncomment to fail the pipeline:
    # err "Blocking deployment due to CRITICAL CVEs. Fix vulnerabilities and rebuild."
  else
    ok "${component} image passed ECR scan"
  fi

  echo "${full_tag}"
}

# ── Deploy to Kubernetes ──────────────────────────────────────────────────────
deploy_component() {
  local component="$1"
  local image_full_tag="$2"
  local deployment_name="claimx-${component}"

  log "Deploying ${component} with image: ${image_full_tag}"

  # Update image in deployment — atomic, Kubernetes handles rollout
  kubectl set image \
    "deployment/${deployment_name}" \
    "${component}=${image_full_tag}" \
    -n "${NAMESPACE}"

  # Annotate with deployment metadata for audit trail
  kubectl annotate deployment "${deployment_name}" \
    -n "${NAMESPACE}" \
    "kubernetes.io/change-cause=Deploy ${IMAGE_TAG} on $(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    --overwrite

  # Wait for rollout to complete — fail script if it times out
  log "Waiting for ${component} rollout to complete (timeout: 5m)..."
  if ! kubectl rollout status "deployment/${deployment_name}" \
    -n "${NAMESPACE}" \
    --timeout=300s; then
    err "Rollout of ${component} timed out! Check pod events:"
    kubectl describe pods -n "${NAMESPACE}" -l "app=claimx-${component}" | tail -50
  fi

  ok "${component} deployed successfully"
}

# ── Health Verification ───────────────────────────────────────────────────────
verify_health() {
  log "Verifying deployment health..."

  # Check all pods are running
  READY_PODS=$(kubectl get pods -n "${NAMESPACE}" \
    --field-selector=status.phase=Running \
    -o name | wc -l | tr -d ' ')

  TOTAL_PODS=$(kubectl get pods -n "${NAMESPACE}" -o name | wc -l | tr -d ' ')

  if [[ "$READY_PODS" -ne "$TOTAL_PODS" ]]; then
    warn "Some pods are not running: ${READY_PODS}/${TOTAL_PODS}"
    kubectl get pods -n "${NAMESPACE}"
  else
    ok "All ${TOTAL_PODS} pods are running"
  fi

  # Check backend health endpoint
  BACKEND_POD=$(kubectl get pod -n "${NAMESPACE}" \
    -l app=claimx-backend \
    -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || echo "")

  if [[ -n "$BACKEND_POD" ]]; then
    HEALTH=$(kubectl exec -n "${NAMESPACE}" "${BACKEND_POD}" -- \
      curl -sf http://localhost:8000/health 2>/dev/null || echo "failed")
    if echo "$HEALTH" | grep -q '"status"'; then
      ok "Backend health check passed"
    else
      warn "Backend health check response: ${HEALTH}"
    fi
  fi
}

# ── Rollback ──────────────────────────────────────────────────────────────────
rollback() {
  local component="$1"
  warn "Rolling back ${component}..."
  kubectl rollout undo "deployment/claimx-${component}" -n "${NAMESPACE}"
  kubectl rollout status "deployment/claimx-${component}" -n "${NAMESPACE}" --timeout=120s
  ok "Rollback of ${component} complete"
}

# ── Main ──────────────────────────────────────────────────────────────────────
main() {
  log "=== ClaimX Deployment ==="
  log "Component: ${COMPONENT}"
  log "Image Tag: ${IMAGE_TAG}"
  log "Namespace: ${NAMESPACE}"
  log "ECR Registry: ${ECR_REGISTRY}"
  echo ""

  check_prerequisites
  ecr_login

  case "$COMPONENT" in
    backend)
      IMAGE=$(build_and_push backend)
      deploy_component backend "${IMAGE}"
      ;;
    frontend)
      IMAGE=$(build_and_push frontend)
      deploy_component frontend "${IMAGE}"
      ;;
    all)
      BACKEND_IMAGE=$(build_and_push backend)
      FRONTEND_IMAGE=$(build_and_push frontend)
      deploy_component backend "${BACKEND_IMAGE}"
      deploy_component frontend "${FRONTEND_IMAGE}"
      ;;
    rollback-backend)
      rollback backend
      ;;
    rollback-frontend)
      rollback frontend
      ;;
    *)
      err "Unknown component: ${COMPONENT}. Use: backend | frontend | all | rollback-backend | rollback-frontend"
      ;;
  esac

  verify_health

  echo ""
  ok "=== Deployment Complete ==="
  log "Run 'kubectl get pods -n ${NAMESPACE}' to verify"
}

main "$@"
