output "eks_cluster_role_arn"      { value = aws_iam_role.eks_cluster.arn }
output "eks_node_role_arn"         { value = aws_iam_role.eks_node.arn }
output "rds_monitoring_role_arn"   { value = aws_iam_role.rds_monitoring.arn }
output "backend_pod_role_arn"      { value = aws_iam_role.backend_pod.arn }
output "oidc_provider_arn"         { value = aws_iam_openid_connect_provider.eks.arn }
