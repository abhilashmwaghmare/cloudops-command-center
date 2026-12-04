# 02 — Terraform Infrastructure as Code (AWS Provisioning)

This guide explains how to provision the cost-controlled AWS infrastructure for **CloudOps Command Center** using modular **Terraform** without creating expensive default services (no EKS, NAT Gateway, ALB, RDS, or ElastiCache by default).

> **Safety Rule**: Never run `terraform apply` automatically in scripts without reviewing `terraform plan`. Always run `terraform destroy` after training labs to eliminate ongoing AWS charges.

---

## 1. Provisioned AWS Architecture (Default Teaching Tier)

```text
Internet
   |
VPC + Public Subnet + Internet Gateway + Route Table
   |
Security Group (80/443 public, 22 restricted to <YOUR_IP>/32)
   |
EC2 Instance (Ubuntu 24.04 LTS, t3.medium, Docker + Compose bootstrap)
   |-- Attached IAM Instance Profile (Least-Privilege: CloudWatch read, optional S3/ECR, SSM)
   |
Optional Modules (Disabled by default via variables):
   - Amazon S3 bucket for Analytics report exports (enable_s3_reports = true)
   - Amazon ECR repositories for Docker images (enable_ecr = true)
   - Advanced folder: optional ALB, RDS, EKS modules for enterprise labs
```

---

## 2. Prerequisites

1. **AWS Account** with an IAM user or SSO role having permission to manage VPC, EC2, IAM, S3 (if enabled), and CloudWatch.
2. **AWS CLI v2** installed and configured:
   ```bash
   aws configure
   aws sts get-caller-identity
   ```
3. **Terraform `>= 1.9.0`** installed:
   ```bash
   terraform -version
   ```
4. **EC2 Key Pair** created in your target region (or rely solely on AWS Systems Manager Session Manager):
   ```bash
   aws ec2 create-key-pair \
     --key-name cloudops-dev-key \
     --query 'KeyMaterial' --output text > ~/.ssh/cloudops-dev-key.pem
   chmod 400 ~/.ssh/cloudops-dev-key.pem
   ```

---

## 3. Terraform Module Layout

```text
infrastructure/terraform/
├── modules/
│   ├── vpc/               # VPC & Internet Gateway
│   ├── networking/        # Public subnet & route table associations
│   ├── security-group/    # Least-privilege HTTP/HTTPS + restricted SSH rules
│   ├── iam/               # EC2 IAM Role, Instance Profile & least-privilege policies
│   ├── ec2/               # Ubuntu EC2 host with Docker/Compose user_data bootstrap
│   └── s3/                # Optional encrypted S3 bucket for reports (off by default)
├── optional/
│   ├── ecr/               # Optional ECR container registries
│   ├── alb/               # Optional Application Load Balancer
│   └── rds/               # Optional Managed PostgreSQL RDS
└── environments/
    └── dev/               # Root module wiring for teaching/dev deployment
        ├── main.tf
        ├── variables.tf
        ├── outputs.tf
        ├── providers.tf
        └── terraform.tfvars.example
```

---

## 4. Step-by-Step Provisioning Workflow

### Step 1: Enter the Target Environment Directory
```bash
cd infrastructure/terraform/environments/dev
```

### Step 2: Create `terraform.tfvars` (Never Commit This File)
```bash
cp terraform.tfvars.example terraform.tfvars
```
Find your current public IP (`curl -s https://checkip.amazonaws.com`) and configure `terraform.tfvars`:
```hcl
project_name      = "cloudops-command-center"
environment       = "dev"
aws_region        = "us-east-1"
instance_type     = "t3.medium"
key_pair_name     = "cloudops-dev-key"
allowed_ssh_cidr  = "203.0.113.10/32"   # Replace with YOUR_PUBLIC_IP/32

# Cost-control flags (keep false unless explicitly demonstrating these integrations)
enable_s3_reports = false
enable_ecr        = false
enable_cloudwatch_read = true
```

### Step 3: Initialize Terraform Providers & Modules
```bash
terraform init
```

### Step 4: Format & Validate Configuration
```bash
terraform fmt -check -recursive
terraform validate
```

### Step 5: Generate & Inspect the Execution Plan
```bash
terraform plan -out=tfplan
```
**Review checklist before applying**:
- Verify only the expected VPC, subnet, IGW, route table, security group, IAM role/profile, and 1 EC2 instance are planned.
- Verify no NAT Gateway, EKS cluster, RDS instance, or ALB appears unless you explicitly enabled an optional module.
- Verify SSH (`port 22`) is restricted to your `/32` CIDR block.

### Step 6: Apply the Infrastructure Plan
```bash
terraform apply tfplan
```

### Step 7: Capture Provisioned Outputs
```bash
terraform output
```
Record:
- `ec2_public_ip`
- `ec2_instance_id`
- `iam_instance_profile_name`
- `s3_reports_bucket_name` (if enabled)

---

## 5. Remote State Best Practice (Team Environments)

For solo classroom demos, local `terraform.tfstate` (excluded via `.gitignore`) is acceptable. For team/production deployments, configure an S3 backend with DynamoDB locking in `backend.tf`:
```hcl
terraform {
  backend "s3" {
    bucket         = "your-org-terraform-state"
    key            = "cloudops-command-center/dev/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "terraform-state-locks"
    encrypt        = true
  }
}
```

---

## 6. Clean Teardown (Cost Hygiene)

When done demonstrating or testing on AWS, destroy all provisioned resources cleanly:
```bash
cd infrastructure/terraform/environments/dev
terraform plan -destroy
terraform destroy
```
Confirm in the AWS Console (EC2, VPC, S3, EBS Volumes) that zero billable resources remain.

---

## 7. Next Step

Proceed to [03-aws-ec2-deployment.md](./03-aws-ec2-deployment.md) to deploy and verify CloudOps Command Center on your newly provisioned EC2 instance.
