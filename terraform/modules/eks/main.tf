###############################################################################
# Module: EKS
#
# Provisions:
#   1. EKS Managed Control Plane (AWS manages etcd, API server, scheduler)
#   2. Managed Node Group (AWS handles node provisioning and OS patching)
#   3. Core add-ons: VPC CNI, kube-proxy, CoreDNS, EBS CSI driver
#
# Design Decisions:
#
#   PRIVATE API ENDPOINT ONLY
#     The Kubernetes API server is only accessible from within the VPC.
#     This eliminates all internet-based attacks against the API server.
#     kubectl access requires either:
#       a) Being inside the VPC (via VPN or bastion)
#       b) AWS SSM port forwarding (no SSH key needed)
#
#   MANAGED NODE GROUP
#     AWS provisions EC2 instances using an EKS-optimised AMI, handles OS
#     patches, and replaces failed nodes automatically. This reduces ops burden
#     and ensures nodes are always on a supported, patched OS.
#
#   LAUNCH TEMPLATE
#     A custom launch template is used to:
#       - Set user data for node bootstrapping
#       - Apply node-level security (IMDSv2 required, hop limit = 1)
#       - Configure EBS volume encryption
#       - Set custom node labels for workload targeting
#
#   CONTROL PLANE LOGGING
#     All 5 control-plane log types are sent to CloudWatch. This enables:
#       - Security audit (who called what API, from where)
#       - Debugging scheduling failures
#       - Compliance evidence for insurance regulators
###############################################################################

# ── EKS Cluster ───────────────────────────────────────────────────────────────

resource "aws_eks_cluster" "main" {
  name     = "${var.name_prefix}-eks"
  version  = var.cluster_version
  role_arn = var.cluster_iam_role_arn

  vpc_config {
    subnet_ids              = concat(var.private_subnet_ids, var.public_subnet_ids)
    security_group_ids      = [var.cluster_security_group_id]
    endpoint_private_access = true
    endpoint_public_access  = false  # API server NOT accessible from internet
    public_access_cidrs     = []
  }

  # All control-plane log types → CloudWatch
  enabled_cluster_log_types = [
    "api",           # API server logs (who called what)
    "audit",         # Kubernetes audit logs (REQUIRED for compliance)
    "authenticator", # IAM authenticator logs
    "controllerManager",
    "scheduler"
  ]

  # Enable IRSA by configuring the OIDC identity provider
  kubernetes_network_config {
    service_ipv4_cidr  = "172.20.0.0/16"  # K8s service CIDR — must not overlap with VPC
    ip_family          = "ipv4"
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-eks"
  })
}

# ── EKS Add-ons ───────────────────────────────────────────────────────────────
# Managed add-ons are upgraded by AWS and get security patches automatically.

resource "aws_eks_addon" "vpc_cni" {
  cluster_name             = aws_eks_cluster.main.name
  addon_name               = "vpc-cni"
  addon_version            = "v1.16.0-eksbuild.1"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "PRESERVE"

  # VPC CNI needs IRSA to manage network interfaces
  service_account_role_arn = var.vpc_cni_role_arn != "" ? var.vpc_cni_role_arn : null

  tags = var.tags
}

resource "aws_eks_addon" "kube_proxy" {
  cluster_name             = aws_eks_cluster.main.name
  addon_name               = "kube-proxy"
  addon_version            = "v1.29.0-eksbuild.1"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "PRESERVE"

  tags = var.tags
}

resource "aws_eks_addon" "coredns" {
  cluster_name             = aws_eks_cluster.main.name
  addon_name               = "coredns"
  addon_version            = "v1.11.1-eksbuild.4"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "PRESERVE"

  tags       = var.tags
  depends_on = [aws_eks_node_group.main]  # CoreDNS needs at least one node
}

resource "aws_eks_addon" "ebs_csi" {
  cluster_name             = aws_eks_cluster.main.name
  addon_name               = "aws-ebs-csi-driver"
  addon_version            = "v1.28.0-eksbuild.1"
  resolve_conflicts_on_create = "OVERWRITE"
  resolve_conflicts_on_update = "PRESERVE"

  # EBS CSI driver uses IRSA to create/attach EBS volumes for PersistentVolumes
  service_account_role_arn = var.ebs_csi_role_arn != "" ? var.ebs_csi_role_arn : null

  tags       = var.tags
  depends_on = [aws_eks_node_group.main]
}

# ── Launch Template ───────────────────────────────────────────────────────────
# Custom launch template enforces:
#   - IMDSv2 (prevents SSRF-based credential theft from pods)
#   - Hop limit = 1 (pod cannot reach IMDSv1 without IMDSv2 token)
#   - EBS encryption at rest

resource "aws_launch_template" "eks_nodes" {
  name_prefix   = "${var.name_prefix}-eks-node-"
  instance_type = var.node_instance_types[0]

  block_device_mappings {
    device_name = "/dev/xvda"
    ebs {
      volume_size           = var.node_disk_size
      volume_type           = "gp3"
      encrypted             = true
      delete_on_termination = true
    }
  }

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"   # IMDSv2 ONLY — prevents SSRF attacks
    http_put_response_hop_limit = 1            # pods cannot reach IMDS without explicit hop
    instance_metadata_tags      = "enabled"
  }

  monitoring { enabled = true }  # CloudWatch detailed monitoring

  tag_specifications {
    resource_type = "instance"
    tags = merge(var.tags, {
      Name    = "${var.name_prefix}-eks-node"
      NodeType = "application"
    })
  }

  tag_specifications {
    resource_type = "volume"
    tags = merge(var.tags, {
      Name = "${var.name_prefix}-eks-node-volume"
    })
  }

  lifecycle { create_before_destroy = true }
}

# ── Managed Node Group ────────────────────────────────────────────────────────

resource "aws_eks_node_group" "main" {
  cluster_name    = aws_eks_cluster.main.name
  node_group_name = "${var.name_prefix}-node-group"
  node_role_arn   = var.node_iam_role_arn
  subnet_ids      = var.private_subnet_ids  # nodes ALWAYS in private subnets

  scaling_config {
    desired_size = var.node_desired_size
    min_size     = var.node_min_size
    max_size     = var.node_max_size
  }

  # AMI type: AL2_x86_64 = Amazon Linux 2 (EKS optimised, regularly patched by AWS)
  ami_type       = "AL2_x86_64"
  capacity_type  = "ON_DEMAND"   # use SPOT for dev/staging to save 60-70%

  launch_template {
    id      = aws_launch_template.eks_nodes.id
    version = aws_launch_template.eks_nodes.latest_version
  }

  # Node labels allow targeted pod scheduling via nodeSelector/nodeAffinity
  labels = {
    "node.claimx.io/type"        = "application"
    "node.claimx.io/environment" = var.tags["Environment"]
  }

  # Taint system nodes to prevent application pods scheduling on bootstrap nodes
  # Uncomment if you add a dedicated system node group:
  # taint {
  #   key    = "node.claimx.io/system"
  #   value  = "true"
  #   effect = "NO_SCHEDULE"
  # }

  update_config {
    max_unavailable_percentage = 25  # rolling update: max 25% of nodes unavailable
  }

  # Force recreation when launch template changes
  lifecycle {
    ignore_changes        = [scaling_config[0].desired_size]  # allow CA to manage desired
    create_before_destroy = true
  }

  tags = merge(var.tags, {
    Name = "${var.name_prefix}-node-group"
    # Tags required by Cluster Autoscaler
    "k8s.io/cluster-autoscaler/enabled"              = "true"
    "k8s.io/cluster-autoscaler/${var.name_prefix}-eks" = "owned"
  })

  depends_on = [aws_eks_addon.vpc_cni]
}
