variable "project_name" {
  description = "Base platform name prefix"
  type        = string
}

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "List of two availability zones"
  type        = list(string)
  default     = ["ap-southeast-1a", "ap-southeast-1b"]
}

variable "single_nat_gateway" {
  description = "Use a single NAT Gateway for cost efficiency in non-prod"
  type        = bool
  default     = true
}

variable "flow_log_retention_days" {
  description = "CloudWatch retention in days for VPC Flow Logs"
  type        = number
  default     = 30
}
