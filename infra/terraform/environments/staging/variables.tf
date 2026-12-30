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
  description = "Restricted CIDR blocks for staging EKS API access"
  type        = list(string)
  default     = ["10.20.0.0/16"]
}
