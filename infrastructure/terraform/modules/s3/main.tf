variable "project_name" { type = string }
variable "bucket_suffix" { type = string }

resource "aws_s3_bucket" "reports" {
  bucket        = "${var.project_name}-reports-${var.bucket_suffix}"
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "reports" {
  bucket                  = aws_s3_bucket.reports.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket_name" { value = aws_s3_bucket.reports.bucket }
output "bucket_arn" { value = aws_s3_bucket.reports.arn }
