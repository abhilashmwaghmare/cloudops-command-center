# Terraform Infrastructure as Code (`infrastructure/terraform/`)

Modular AWS Infrastructure as Code designed for cost-controlled classroom teaching deployments (EC2 + Docker Compose + IAM Instance Profile + Security Groups + optional S3/ECR):

- Core modules: `vpc`, `networking`, `security-group`, `iam`, `ec2`, `s3`
- Optional advanced modules (disabled by default to avoid unexpected AWS charges): `advanced/alb`, `advanced/rds`, `advanced/ecr`
- **Important**: Terraform is never executed automatically; operators explicitly run `terraform plan`, `terraform apply`, and `terraform destroy`.

- **Implementation Phase**: Phase 11
