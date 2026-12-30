module "network" {
  source             = "../../modules/network"
  project_name       = var.project_name
  environment        = "dev"
  vpc_cidr           = "10.10.0.0/16"
  single_nat_gateway = true
}

module "eks" {
  source              = "../../modules/eks"
  project_name        = var.project_name
  environment         = "dev"
  vpc_id              = module.network.vpc_id
  private_subnet_ids  = module.network.private_subnet_ids
  public_access_cidrs = var.public_access_cidrs
  instance_types      = ["t3.medium"]
  desired_size        = 2
  min_size            = 1
  max_size            = 4
  log_retention_days  = 14
}

output "cluster_name" {
  value = module.eks.cluster_name
}

output "cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "external_secrets_irsa_role_arn" {
  value = module.eks.external_secrets_irsa_role_arn
}
