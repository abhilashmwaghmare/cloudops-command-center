# 03 — AWS EC2 Deployment Guide (`AWS_MODE`)

This guide walks step by step through deploying **CloudOps Command Center** on an **AWS EC2** instance using **Docker Compose**, **IAM Instance Roles** (zero static AWS keys), optional **AWS CloudWatch** live host metrics, and optional **Amazon S3** report storage.

---

## 1. Prerequisites

- An Ubuntu 24.04 LTS EC2 instance provisioned via [02-terraform-aws-infrastructure.md](./02-terraform-aws-infrastructure.md) (or manually in AWS Console):
  - Recommended instance size: **`t3.medium`** (2 vCPU, 4 GB RAM, 30 GB gp3 EBS volume) for full 10-service stack.
  - Security Group inbound rules: `80/tcp` (HTTP), `443/tcp` (HTTPS), `22/tcp` (SSH restricted to your IP only).
  - IAM Instance Profile attached with least-privilege permissions (`cloudwatch:GetMetricData`, `cloudwatch:GetMetricStatistics`, `ssm:*` managed policy `AmazonSSMManagedInstanceCore`, plus optional S3/ECR policies).

---

## 2. Step-by-Step EC2 Deployment

### Step 1: Connect to the EC2 Instance

#### Option A — AWS Systems Manager Session Manager (Recommended — No Open SSH Required)
```bash
aws ssm start-session --target <EC2_INSTANCE_ID>
sudo su - ubuntu
```

#### Option B — SSH with Key Pair
```bash
ssh -i ~/.ssh/cloudops-dev-key.pem ubuntu@<EC2_PUBLIC_IP>
```

### Step 2: Verify or Install Docker Engine & Docker Compose v2
If provisioned via Terraform `user_data`, Docker is already installed. Otherwise run:
```bash
sudo apt-get update && sudo apt-get install -y ca-certificates curl git jq
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
newgrp docker

docker --version
docker compose version
```

### Step 3: Verify IAM Instance Profile (No Hardcoded Keys!)
Verify IMDSv2 returns the attached role credentials automatically:
```bash
TOKEN=$(curl -s -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/iam/security-credentials/
INSTANCE_ID=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id)
echo "EC2 Instance ID: $INSTANCE_ID"
```

### Step 4: Clone the Application Repository
```bash
sudo mkdir -p /opt/cloudops
sudo chown -R ubuntu:ubuntu /opt/cloudops
git clone <YOUR_GITHUB_REPO_URL> /opt/cloudops
cd /opt/cloudops
```

### Step 5: Configure `AWS_MODE` Environment File
```bash
cp .env.aws.example .env
```
Generate strong random secrets on the EC2 host:
```bash
openssl rand -hex 32   # Use for JWT_ACCESS_SECRET
openssl rand -hex 32   # Use for JWT_REFRESH_SECRET
openssl rand -hex 32   # Use for INTERNAL_SERVICE_TOKEN
openssl rand -base64 24 # Use for POSTGRES_PASSWORD
```
Edit `.env` (`nano .env`) and set:
```env
APP_MODE=AWS_MODE
NODE_ENV=production
FRONTEND_PORT=80
CORS_ORIGINS=http://<EC2_PUBLIC_IP>

# Strong generated secrets (never reuse local dev defaults)
JWT_ACCESS_SECRET=<GENERATED_SECRET_1>
JWT_REFRESH_SECRET=<GENERATED_SECRET_2>
INTERNAL_SERVICE_TOKEN=<GENERATED_SECRET_3>
POSTGRES_PASSWORD=<GENERATED_DB_PASSWORD>
DATABASE_URL=postgresql://cloudops_admin:<GENERATED_DB_PASSWORD>@postgres:5432/cloudops

# Keep Kafka off on t3.medium to stay within 4GB RAM
KAFKA_ENABLED=false

# Simulated microservice metrics stay explicitly tagged SIMULATED
SIMULATOR_ENABLED=true

# Optional AWS Integrations (opt-in)
AWS_REGION=us-east-1
AWS_CLOUDWATCH_ENABLED=false
AWS_INSTANCE_ID=<i-0123456789abcdef0>
AWS_S3_REPORTS_ENABLED=false
AWS_S3_REPORTS_BUCKET=
```
Lock down `.env` file permissions:
```bash
chmod 600 .env
```

### Step 6: Start the Application Stack on EC2
```bash
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build
```
Monitor boot progress:
```bash
docker compose ps
docker compose logs -f --tail=50 api-gateway auth-service monitoring-service
```

### Step 7: Verify Deployment Health
```bash
# Local check on EC2
curl -s http://localhost:8000/health | jq .
python3 scripts/smoke_test.py --base-url http://localhost:8000

# External check from your laptop browser
# Open: http://<EC2_PUBLIC_IP>
```

---

## 3. Enabling Real AWS CloudWatch & S3 Integrations (Optional)

### Enable Real EC2 CloudWatch Metrics
1. Confirm your EC2 IAM Role allows `cloudwatch:GetMetricData` and `cloudwatch:GetMetricStatistics`.
2. Update `.env`:
   ```env
   AWS_CLOUDWATCH_ENABLED=true
   AWS_INSTANCE_ID=<YOUR_INSTANCE_ID>
   ```
3. Restart Monitoring Service:
   ```bash
   docker compose restart monitoring-service
   ```
4. Verify in the UI:
   - Real EC2 metrics (`CPUUtilization`, `NetworkIn`, `NetworkOut`) display an **`AWS LIVE (CloudWatch)`** badge (`data_source: "AWS_CLOUDWATCH"`).
   - Microservice simulation metrics continue to display an explicit **`SIMULATED`** badge (`data_source: "SIMULATED"`).

### Enable S3 Report Archiving
1. Enable the S3 module in Terraform (`enable_s3_reports = true`) and attach least-privilege `s3:PutObject` / `s3:GetObject` to that bucket ARN only.
2. Update `.env`:
   ```env
   AWS_S3_REPORTS_ENABLED=true
   AWS_S3_REPORTS_BUCKET=<YOUR_S3_BUCKET_NAME>
   ```
3. Restart Analytics Service:
   ```bash
   docker compose restart analytics-service
   ```

---

## 4. Enabling HTTPS (TLS) with a Custom Domain (Optional Production Hardening)

If you attach a domain name (e.g., `cloudops.example.com`) via Route 53 A-record pointing to `<EC2_PUBLIC_IP>`:
1. Install Nginx + Certbot on the EC2 host (or mount Let's Encrypt certs into the frontend Nginx container):
   ```bash
   sudo apt-get install -y certbot
   sudo certbot certonly --standalone -d cloudops.example.com
   ```
2. Update `CORS_ORIGINS=https://cloudops.example.com` and `VITE_API_BASE_URL=https://cloudops.example.com/api/v1`.
3. Enable `443/tcp` in the Security Group and reload Nginx.

---

## 5. Updating & Rolling Back on EC2

### Standard Update (Using Git + Compose)
```bash
cd /opt/cloudops
git fetch origin
git checkout <NEW_COMMIT_SHA_OR_MAIN>
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build
python3 scripts/smoke_test.py --base-url http://localhost:8000
```

### Rollback to Previous Working Release
```bash
cd /opt/cloudops
git checkout <PREVIOUS_WORKING_COMMIT_SHA>
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build
python3 scripts/smoke_test.py --base-url http://localhost:8000
```

### Backup PostgreSQL Before Major Releases
```bash
mkdir -p /opt/cloudops/backups
docker compose exec -T postgres pg_dump -U cloudops_admin cloudops > /opt/cloudops/backups/cloudops_$(date +%Y%m%d_%H%M%S).sql
```
