# Optional ECR Module (disabled by default to keep classroom costs minimal)
variable "service_names" {
  type    = list(string)
  default = ["frontend", "api-gateway", "auth-service", "user-service", "monitoring-service", "alert-service", "deployment-service", "incident-service", "log-service", "analytics-service", "notification-service"]
}

resource "aws_ecr_repository" "services" {
  for_each             = toset(var.service_names)
  name                 = "cloudops-${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration { scan_on_push = true }
}
