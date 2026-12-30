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
  description = "Allowed CIDR blocks for EKS API public access"
  type        = list(string)
  default     = ["0.0.0.0/0"]
}
