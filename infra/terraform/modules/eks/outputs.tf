output "cluster_name" {
  description = "EKS cluster name"
  value       = aws_eks_cluster.this.name
}

output "cluster_endpoint" {
  description = "EKS Kubernetes API server endpoint"
  value       = aws_eks_cluster.this.endpoint
}

output "oidc_provider_arn" {
  description = "ARN of the EKS OIDC provider for IRSA"
  value       = aws_iam_openid_connect_provider.eks.arn
}

output "external_secrets_irsa_role_arn" {
  description = "IAM role ARN for External Secrets Operator ServiceAccount"
  value       = aws_iam_role.external_secrets_irsa.arn
}

output "kms_key_arn" {
  description = "KMS key ARN used for EKS secrets encryption"
  value       = aws_kms_key.eks.arn
}
