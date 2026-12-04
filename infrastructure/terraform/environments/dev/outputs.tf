output "ec2_instance_id" { value = module.ec2.instance_id }
output "ec2_public_ip" { value = module.ec2.public_ip }
output "iam_role_arn" { value = module.iam.iam_role_arn }
output "s3_reports_bucket" { value = var.enable_s3_reports ? module.s3[0].bucket_name : "disabled" }
