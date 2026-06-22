###############################################################################
# HashiCorp Vault Policy: claimx-jenkins
#
# Grants the Jenkins pipeline access to secrets needed for:
#   - ECR authentication (AWS credentials)
#   - Kubernetes deployment (kubeconfig or IRSA)
#   - Slack/PagerDuty notification webhooks
#   - SonarQube token
#
# Jenkins authenticates via Vault AppRole method:
#   Role ID + Secret ID → Vault token → Read secrets
###############################################################################

# Deployment credentials — AWS keys for ECR push and kubectl
path "secret/data/claimx/ci/aws" {
  capabilities = ["read"]
}

# Notification webhooks
path "secret/data/claimx/ci/slack" {
  capabilities = ["read"]
}

path "secret/data/claimx/ci/pagerduty" {
  capabilities = ["read"]
}

# SonarQube analysis token
path "secret/data/claimx/ci/sonarqube" {
  capabilities = ["read"]
}

# Allow reading dynamic secrets for staging DB (integration tests)
path "database/creds/claimx-staging-readonly-role" {
  capabilities = ["read"]
}

# Revoke own tokens when done (cleanup)
path "auth/token/revoke-self" {
  capabilities = ["update"]
}
