///////////////////////////////////////////////////////////////////////////////
// Shared Library: claimxNotify
// Centralised Slack notification helper for all pipeline events.
///////////////////////////////////////////////////////////////////////////////

def started(String channel, String tag) {
    slackSend(
        channel: channel,
        color: '#36a64f',
        message: """:rocket: *ClaimX Build Started*
• Tag: `${tag}`
• Branch: `${env.BRANCH_NAME}`
• Build: <${env.BUILD_URL}|#${env.BUILD_NUMBER}>
• Triggered by: ${env.BUILD_USER_ID ?: 'SCM poll'}"""
    )
}

def success(String channel, String tag, String deployEnv) {
    slackSend(
        channel: channel,
        color: 'good',
        message: """:white_check_mark: *ClaimX Deploy SUCCESS*
• Tag: `${tag}`
• Environment: `${deployEnv}`
• Build: <${env.BUILD_URL}|#${env.BUILD_NUMBER}>
• Duration: ${currentBuild.durationString}"""
    )
}

def failed(String channel, String tag, String deployEnv, String result) {
    slackSend(
        channel: channel,
        color: 'danger',
        message: """:x: *ClaimX Build/Deploy FAILED*
• Tag: `${tag}`
• Environment: `${deployEnv}`
• Result: ${result}
• Build: <${env.BUILD_URL}console|#${env.BUILD_NUMBER}>"""
    )
}

def deployFailed(String channel, String deployEnv, String tag) {
    slackSend(
        channel: channel,
        color: 'danger',
        message: """:rotating_light: *ClaimX Deploy FAILED — Rollback Initiated*
• Environment: `${deployEnv}`
• Tag: `${tag}`
• Action: Automatic rollback in progress
• Build: <${env.BUILD_URL}console|#${env.BUILD_NUMBER}>"""
    )
}

def pendingApproval(String channel, String tag) {
    slackSend(
        channel: channel,
        color: 'warning',
        message: """:hourglass: *ClaimX Production Deploy Pending Approval*
• Tag: `${tag}`
• Approvers: platform-team, devops-lead
• Approve: <${env.BUILD_URL}input|Click here>
• Expires: 2 hours"""
    )
}

def unstable(String channel, String tag) {
    slackSend(
        channel: channel,
        color: 'warning',
        message: """:warning: *ClaimX Build UNSTABLE*
• Tag: `${tag}`
• Build: <${env.BUILD_URL}|#${env.BUILD_NUMBER}>
• Action Required: Check test results"""
    )
}

def pageOnCall(String message) {
    // Integrate with PagerDuty / OpsGenie via webhook
    httpRequest(
        url: env.PAGERDUTY_WEBHOOK_URL ?: 'https://events.pagerduty.com/v2/enqueue',
        httpMode: 'POST',
        contentType: 'APPLICATION_JSON',
        requestBody: groovy.json.JsonOutput.toJson([
            routing_key: env.PAGERDUTY_ROUTING_KEY ?: '',
            event_action: 'trigger',
            payload: [
                summary: message,
                severity: 'critical',
                source: 'Jenkins CI/CD',
                component: 'ClaimX',
                group: 'platform',
            ]
        ])
    )
}

return this
