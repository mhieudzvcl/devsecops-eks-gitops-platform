variable "aws_region" {
  description = "AWS deployment region"
  type        = string
  default     = "ap-southeast-1"
}

variable "project_name" {
  description = "Platform identifier"
  type        = string
  default     = "devsecops-eks-gitops"
}

variable "public_access_cidrs" {
  description = "Strictly scoped corporate/VPN CIDRs for prod EKS API access"
  type        = list(string)
  default     = ["10.30.0.0/16"]
}
