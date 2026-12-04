variable "project_name" {
  type    = string
  default = "cloudops-command-center"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "instance_type" {
  type    = string
  default = "t3.medium"
}

variable "key_pair_name" {
  type    = string
  default = ""
}

variable "allowed_ssh_cidr" {
  type = string
}

variable "enable_cloudwatch_read" {
  type    = bool
  default = true
}

variable "enable_s3_reports" {
  type    = bool
  default = false
}

variable "s3_bucket_suffix" {
  type    = string
  default = "dev-training"
}
