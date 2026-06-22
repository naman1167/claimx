variable "name_prefix" {
  type = string
}

variable "aws_account_id" {
  type = string
}

variable "aws_region" {
  type = string
}

variable "aws_partition" {
  type = string
}

variable "ecr_repository_arns" {
  type    = list(string)
  default = []
}

variable "eks_oidc_issuer_url" {
  type    = string
  default = ""
}

variable "tags" {
  type    = map(string)
  default = {}
}
