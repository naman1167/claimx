///////////////////////////////////////////////////////////////////////////////
// Shared Library: claimxDeploy
//
// Handles Kubernetes deployment, rollout monitoring, and rollback.
// Used from Jenkinsfile as: claimxDeploy.rolloutWithVerification(...)
///////////////////////////////////////////////////////////////////////////////

def rolloutWithVerification(Map args) {
    def env         = args.env           ?: error("env required")
    def backendImg  = args.backendImage  ?: error("backendImage required")
    def frontendImg = args.frontendImage ?: error("frontendImage required")
    def ns          = args.namespace     ?: 'claimx'
    def cluster     = args.clusterName   ?: error("clusterName required")
    def region      = args.awsRegion     ?: 'ap-south-1'
    def timeout     = args.timeout       ?: 300

    echo "Configuring kubectl for cluster: ${cluster}"
    sh """
        aws eks update-kubeconfig \
            --region ${region} \
            --name ${cluster} \
            --alias ${env}
    """

    echo "Deploying backend: ${backendImg}"
    sh """
        kubectl set image deployment/claimx-backend \
            backend=${backendImg} \
            -n ${ns}

        kubectl annotate deployment/claimx-backend \
            -n ${ns} \
            kubernetes.io/change-cause="Jenkins build ${BUILD_NUMBER} - ${GIT_SHA}" \
            --overwrite
    """

    echo "Deploying frontend: ${frontendImg}"
    sh """
        kubectl set image deployment/claimx-frontend \
            frontend=${frontendImg} \
            -n ${ns}

        kubectl annotate deployment/claimx-frontend \
            -n ${ns} \
            kubernetes.io/change-cause="Jenkins build ${BUILD_NUMBER} - ${GIT_SHA}" \
            --overwrite
    """

    echo "Waiting for rollouts to complete (timeout: ${timeout}s)..."
    sh """
        kubectl rollout status deployment/claimx-backend \
            -n ${ns} \
            --timeout=${timeout}s

        kubectl rollout status deployment/claimx-frontend \
            -n ${ns} \
            --timeout=${timeout}s
    """

    // Post-deploy verification: check pod health
    verifyPodHealth(namespace: ns)
}

def verifyPodHealth(Map args) {
    def ns = args.namespace ?: 'claimx'

    sh """
        echo "Verifying pod health in namespace: ${ns}"

        BACKEND_READY=\$(kubectl get deployment claimx-backend \
            -n ${ns} \
            -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo 0)

        BACKEND_DESIRED=\$(kubectl get deployment claimx-backend \
            -n ${ns} \
            -o jsonpath='{.spec.replicas}' 2>/dev/null || echo 1)

        if [ "\${BACKEND_READY}" -lt "\${BACKEND_DESIRED}" ]; then
            echo "ERROR: Backend not fully ready: \${BACKEND_READY}/\${BACKEND_DESIRED}"
            kubectl describe pods -n ${ns} -l app=claimx-backend | tail -30
            exit 1
        fi

        FRONTEND_READY=\$(kubectl get deployment claimx-frontend \
            -n ${ns} \
            -o jsonpath='{.status.readyReplicas}' 2>/dev/null || echo 0)

        echo "Backend pods ready: \${BACKEND_READY}/\${BACKEND_DESIRED}"
        echo "Frontend pods ready: \${FRONTEND_READY}"
        echo "Pod health verification PASSED"
    """
}

def rollback(Map args) {
    def env = args.env       ?: 'staging'
    def ns  = args.namespace ?: 'claimx'

    echo "INITIATING ROLLBACK for ${env}"

    sh """
        echo "Rolling back claimx-backend..."
        kubectl rollout undo deployment/claimx-backend -n ${ns}
        kubectl rollout status deployment/claimx-backend -n ${ns} --timeout=120s

        echo "Rolling back claimx-frontend..."
        kubectl rollout undo deployment/claimx-frontend -n ${ns}
        kubectl rollout status deployment/claimx-frontend -n ${ns} --timeout=120s

        echo "Rollback complete. Current images:"
        kubectl get deployment claimx-backend -n ${ns} -o jsonpath='{.spec.template.spec.containers[0].image}'
        kubectl get deployment claimx-frontend -n ${ns} -o jsonpath='{.spec.template.spec.containers[0].image}'
    """
}

return this
