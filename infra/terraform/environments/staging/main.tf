module "network" {
  source             = "../../modules/network"
  project_name       = var.project_name
  environment        = "staging"
  vpc_cidr           = "10.20.0.0/16"
  single_nat_gateway = true
}

module "eks" {
  source              = "../../modules/eks"
  project_name        = var.project_name
  environment         = "staging"
  vpc_id              = module.network.vpc_id
  private_subnet_ids  = module.network.private_subnet_ids
  public_access_cidrs = var.public_access_cidrs
  instance_types      = ["t3.medium"]
  desired_size        = 3
  min_size            = 2
  max_size            = 6
  log_retention_days  = 30
}

output "cluster_name" {
  value = module.eks.cluster_name
}

output "external_secrets_irsa_role_arn" {
  value = module.eks.external_secrets_irsa_role_arn
}
