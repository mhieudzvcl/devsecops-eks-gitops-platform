module "network" {
  source                  = "../../modules/network"
  project_name            = var.project_name
  environment             = "prod"
  vpc_cidr                = "10.30.0.0/16"
  single_nat_gateway      = false
  flow_log_retention_days = 90
}

module "eks" {
  source                 = "../../modules/eks"
  project_name           = var.project_name
  environment            = "prod"
  vpc_id                 = module.network.vpc_id
  private_subnet_ids     = module.network.private_subnet_ids
  endpoint_public_access = false
  public_access_cidrs    = var.public_access_cidrs
  instance_types         = ["m6i.large"]
  desired_size           = 4
  min_size               = 3
  max_size               = 10
  log_retention_days     = 90
}

output "cluster_name" {
  value = module.eks.cluster_name
}

output "external_secrets_irsa_role_arn" {
  value = module.eks.external_secrets_irsa_role_arn
}
