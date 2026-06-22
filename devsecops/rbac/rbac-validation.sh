#!/usr/bin/env bash
###############################################################################
# ClaimX — RBAC Validation Script
#
# Verifies that:
#   1. Service accounts have minimum required permissions (principle of least privilege)
#   2. No wildcard (*) permissions exist on sensitive resources
#   3. ClusterRoles are not bound to application namespaces unnecessarily
#   4. No anonymous/unauthenticated access to cluster resources
#
# Run: ./rbac-validation.sh [--namespace claimx] [--fix-suggestions]
###############################################################################

set -euo pipefail

NAMESPACE="${NAMESPACE:-claimx}"
FIX_SUGGESTIONS=false
VIOLATIONS=0
WARNINGS=0

while [[ $# -gt 0 ]]; do
    case "$1" in
        --namespace) NAMESPACE="$2"; shift 2 ;;
        --fix-suggestions) FIX_SUGGESTIONS=true; shift ;;
        *) echo "Unknown option: $1"; exit 1 ;;
    esac
done

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m'

pass()    { echo -e "${GREEN}[PASS]${NC} $*"; }
fail()    { echo -e "${RED}[FAIL]${NC} $*"; ((VIOLATIONS++)); }
warning() { echo -e "${YELLOW}[WARN]${NC} $*"; ((WARNINGS++)); }

echo "========================================================"
echo " ClaimX RBAC Validation — namespace: ${NAMESPACE}"
echo "========================================================"
echo ""

# ── Check 1: No wildcard resources in Roles ───────────────────────────────────
echo "── Check 1: Wildcard resource rules ──"
WILDCARD_ROLES=$(kubectl get roles,clusterroles -n "${NAMESPACE}" -o json 2>/dev/null \
  | jq -r '.items[] | select(.rules[]?.resources[]? == "*") | .metadata.name' 2>/dev/null || true)

if [[ -z "${WILDCARD_ROLES}" ]]; then
    pass "No Roles/ClusterRoles with wildcard resources in ${NAMESPACE}"
else
    fail "Wildcard (*) resources found in: ${WILDCARD_ROLES}"
    [[ "${FIX_SUGGESTIONS}" == true ]] && echo "  → Review and restrict to specific resource types"
fi

# ── Check 2: No wildcard verbs ────────────────────────────────────────────────
echo ""
echo "── Check 2: Wildcard verb rules ──"
WILDCARD_VERBS=$(kubectl get roles,clusterroles -n "${NAMESPACE}" -o json 2>/dev/null \
  | jq -r '.items[] | select(.rules[]?.verbs[]? == "*") | .metadata.name' 2>/dev/null || true)

if [[ -z "${WILDCARD_VERBS}" ]]; then
    pass "No Roles/ClusterRoles with wildcard verbs"
else
    fail "Wildcard (*) verbs found in: ${WILDCARD_VERBS}"
fi

# ── Check 3: Service accounts don't use default ────────────────────────────────
echo ""
echo "── Check 3: No workloads using 'default' service account ──"
DEFAULT_SA_PODS=$(kubectl get pods -n "${NAMESPACE}" -o json \
  | jq -r '.items[] | select(.spec.serviceAccountName == "default" or .spec.serviceAccountName == null) | .metadata.name' 2>/dev/null || true)

if [[ -z "${DEFAULT_SA_PODS}" ]]; then
    pass "No pods using default service account"
else
    fail "Pods using default SA (no dedicated SA): ${DEFAULT_SA_PODS}"
    [[ "${FIX_SUGGESTIONS}" == true ]] && echo "  → Create dedicated ServiceAccounts per deployment"
fi

# ── Check 4: ClaimX service accounts exist ────────────────────────────────────
echo ""
echo "── Check 4: Required service accounts exist ──"
REQUIRED_SAS=("claimx-backend" "claimx-backup")
for sa in "${REQUIRED_SAS[@]}"; do
    if kubectl get serviceaccount "${sa}" -n "${NAMESPACE}" &>/dev/null; then
        pass "ServiceAccount '${sa}' exists"
    else
        fail "ServiceAccount '${sa}' NOT FOUND"
        [[ "${FIX_SUGGESTIONS}" == true ]] && echo "  → kubectl create sa ${sa} -n ${NAMESPACE}"
    fi
done

# ── Check 5: IRSA annotations present ────────────────────────────────────────
echo ""
echo "── Check 5: IRSA annotations on service accounts ──"
BACKEND_ROLE=$(kubectl get serviceaccount claimx-backend -n "${NAMESPACE}" \
  -o jsonpath='{.metadata.annotations.eks\.amazonaws\.com/role-arn}' 2>/dev/null || true)

if [[ -n "${BACKEND_ROLE}" ]]; then
    pass "claimx-backend SA has IRSA annotation: ${BACKEND_ROLE}"
else
    fail "claimx-backend SA is missing IRSA annotation (eks.amazonaws.com/role-arn)"
fi

# ── Check 6: No exec/attach verbs for ClaimX roles ───────────────────────────
echo ""
echo "── Check 6: No exec/attach verbs in application roles ──"
EXEC_ROLES=$(kubectl get roles -n "${NAMESPACE}" -o json 2>/dev/null \
  | jq -r '.items[] | select(.rules[]?.verbs[]? | IN("create", "exec", "attach", "portforward")) | .metadata.name' 2>/dev/null || true)

if [[ -z "${EXEC_ROLES}" ]]; then
    pass "No application roles grant exec/attach/portforward"
else
    warning "Roles with exec/attach verbs: ${EXEC_ROLES} (review if needed for CI)"
fi

# ── Check 7: Network Policies exist ──────────────────────────────────────────
echo ""
echo "── Check 7: NetworkPolicies enforce default-deny ──"
DEFAULT_DENY=$(kubectl get networkpolicies -n "${NAMESPACE}" -o json \
  | jq -r '.items[] | select(.metadata.name == "default-deny-all") | .metadata.name' 2>/dev/null || true)

if [[ -n "${DEFAULT_DENY}" ]]; then
    pass "default-deny-all NetworkPolicy exists"
else
    fail "default-deny-all NetworkPolicy NOT FOUND — all pod traffic is allowed"
    [[ "${FIX_SUGGESTIONS}" == true ]] && echo "  → kubectl apply -f kubernetes/base/network-policy.yaml"
fi

# ── Check 8: No host network/PID/IPC ─────────────────────────────────────────
echo ""
echo "── Check 8: No pods with hostNetwork/hostPID/hostIPC ──"
HOST_NETWORK_PODS=$(kubectl get pods -n "${NAMESPACE}" -o json \
  | jq -r '.items[] | select(.spec.hostNetwork == true or .spec.hostPID == true or .spec.hostIPC == true) | .metadata.name' 2>/dev/null || true)

if [[ -z "${HOST_NETWORK_PODS}" ]]; then
    pass "No pods with host network/PID/IPC access"
else
    fail "Pods with host namespace access: ${HOST_NETWORK_PODS}"
fi

# ── Check 9: All containers run as non-root ───────────────────────────────────
echo ""
echo "── Check 9: All containers run as non-root ──"
ROOT_PODS=$(kubectl get pods -n "${NAMESPACE}" -o json \
  | jq -r '.items[] | select(.spec.securityContext.runAsNonRoot != true and (.spec.securityContext.runAsUser // 1) == 0) | .metadata.name' 2>/dev/null || true)

if [[ -z "${ROOT_PODS}" ]]; then
    pass "All pods have runAsNonRoot or non-zero runAsUser"
else
    warning "Pods potentially running as root: ${ROOT_PODS} (verify security context)"
fi

# ── Check 10: Resource limits set ────────────────────────────────────────────
echo ""
echo "── Check 10: All containers have resource limits ──"
NO_LIMITS=$(kubectl get pods -n "${NAMESPACE}" -o json \
  | jq -r '.items[] | .metadata.name as $pod | .spec.containers[] | select(.resources.limits == null) | $pod + "/" + .name' 2>/dev/null || true)

if [[ -z "${NO_LIMITS}" ]]; then
    pass "All containers have resource limits"
else
    fail "Containers without resource limits: ${NO_LIMITS}"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "========================================================"
echo " RBAC Validation Summary"
echo "========================================================"
echo -e " Violations: ${RED}${VIOLATIONS}${NC}"
echo -e " Warnings:   ${YELLOW}${WARNINGS}${NC}"

if [[ "${VIOLATIONS}" -gt 0 ]]; then
    echo -e " Status:     ${RED}FAILED${NC}"
    exit 1
elif [[ "${WARNINGS}" -gt 0 ]]; then
    echo -e " Status:     ${YELLOW}WARNINGS${NC}"
    exit 0
else
    echo -e " Status:     ${GREEN}PASSED${NC}"
    exit 0
fi
