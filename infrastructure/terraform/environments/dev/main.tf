module "vpc" {
  source       = "../../modules/vpc"
  project_name = "${var.project_name}-${var.environment}"
}

module "networking" {
  source       = "../../modules/networking"
  project_name = "${var.project_name}-${var.environment}"
  vpc_id       = module.vpc.vpc_id
  igw_id       = module.vpc.igw_id
}

module "security_group" {
  source           = "../../modules/security-group"
  project_name     = "${var.project_name}-${var.environment}"
  vpc_id           = module.vpc.vpc_id
  allowed_ssh_cidr = var.allowed_ssh_cidr
}

module "s3" {
  count         = var.enable_s3_reports ? 1 : 0
  source        = "../../modules/s3"
  project_name  = "${var.project_name}-${var.environment}"
  bucket_suffix = var.s3_bucket_suffix
}

module "iam" {
  source                 = "../../modules/iam"
  project_name           = "${var.project_name}-${var.environment}"
  enable_cloudwatch_read = var.enable_cloudwatch_read
  s3_bucket_arn          = var.enable_s3_reports ? module.s3[0].bucket_arn : ""
}

module "ec2" {
  source               = "../../modules/ec2"
  project_name         = "${var.project_name}-${var.environment}"
  instance_type        = var.instance_type
  subnet_id            = module.networking.public_subnet_id
  security_group_id    = module.security_group.security_group_id
  iam_instance_profile = module.iam.instance_profile_name
  key_pair_name        = var.key_pair_name
}
