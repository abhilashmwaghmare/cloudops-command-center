variable "project_name" { type = string }
variable "vpc_id" { type = string }
variable "allowed_ssh_cidr" { type = string }

resource "aws_security_group" "app_ec2" {
  name        = "${var.project_name}-ec2-sg"
  description = "Least-privilege ingress for CloudOps EC2 host"
  vpc_id      = var.vpc_id

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "Restricted SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.allowed_ssh_cidr]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project_name}-ec2-sg" }
}

output "security_group_id" { value = aws_security_group.app_ec2.id }
