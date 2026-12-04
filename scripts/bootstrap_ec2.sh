#!/usr/bin/env bash
# =============================================================================
# CloudOps Command Center - One-Command AWS EC2 Bootstrap & Deploy Script
# Supports Ubuntu 22.04/24.04 and Amazon Linux 2023.
# Safe: Never requires hardcoded AWS keys (uses attached EC2 IAM Instance Role).
# =============================================================================
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/abhilashmwaghmare/cloudops-command-center.git}"
INSTALL_DIR="${INSTALL_DIR:-/opt/cloudops}"

echo "=== [1/6] Checking system memory & configuring swap if < 3.5 GB ==="
MEM_MB=$(free -m | awk '/^Mem:/{print $2}')
if [ "${MEM_MB}" -lt 3500 ] && [ ! -f /swapfile ]; then
  echo "Detected ${MEM_MB} MB RAM (< 3.5 GB). Creating 2 GB swapfile for safe Docker builds..."
  sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "=== [2/6] Installing Docker, Docker Compose v2, Git & Python3 ==="
if command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl git jq python3 openssl
  if ! command -v docker >/dev/null 2>&1; then
    curl -fsSL https://get.docker.com | sudo sh
  fi
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf update -y
  sudo dnf install -y docker git jq python3 openssl
  sudo systemctl enable --now docker
  if ! docker compose version >/dev/null 2>&1; then
    sudo mkdir -p /usr/local/lib/docker/cli-plugins
    sudo curl -SL "https://github.com/docker/compose/releases/download/v2.29.7/docker-compose-linux-$(uname -m)" \
      -o /usr/local/lib/docker/cli-plugins/docker-compose
    sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
  fi
fi

sudo systemctl enable --now docker
sudo usermod -aG docker "$USER" || true

echo "=== [3/6] Cloning / Updating CloudOps Command Center into ${INSTALL_DIR} ==="
sudo mkdir -p "${INSTALL_DIR}"
sudo chown -R "$USER:$USER" "${INSTALL_DIR}"
if [ -d "${INSTALL_DIR}/.git" ]; then
  cd "${INSTALL_DIR}"
  git fetch origin
  git pull origin main
else
  git clone "${REPO_URL}" "${INSTALL_DIR}"
  cd "${INSTALL_DIR}"
fi

echo "=== [4/6] Detecting EC2 Metadata (IMDSv2) & Generating Secure .env ==="
IMDS_TOKEN=$(curl -sS --max-time 2 -X PUT "http://169.254.169.254/latest/api/token" \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 300" || true)
EC2_PUBLIC_IP=$(curl -sS --max-time 2 -H "X-aws-ec2-metadata-token: ${IMDS_TOKEN}" \
  http://169.254.169.254/latest/meta-data/public-ipv4 || curl -sS --max-time 3 https://checkip.amazonaws.com || echo "localhost")
EC2_INSTANCE_ID=$(curl -sS --max-time 2 -H "X-aws-ec2-metadata-token: ${IMDS_TOKEN}" \
  http://169.254.169.254/latest/meta-data/instance-id || echo "")
EC2_REGION=$(curl -sS --max-time 2 -H "X-aws-ec2-metadata-token: ${IMDS_TOKEN}" \
  http://169.254.169.254/latest/meta-data/placement/region || echo "us-east-1")

if [ ! -f .env ]; then
  JWT_ACCESS=$(openssl rand -hex 32)
  JWT_REFRESH=$(openssl rand -hex 32)
  INTERNAL_TOKEN=$(openssl rand -hex 32)
  DB_PASS=$(openssl rand -hex 18)

  cat > .env <<EOF
APP_MODE=AWS_MODE
NODE_ENV=production
LOG_LEVEL=info
FRONTEND_PORT=80
CORS_ORIGINS=http://${EC2_PUBLIC_IP},http://localhost
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=300
JWT_ACCESS_SECRET=${JWT_ACCESS}
JWT_REFRESH_SECRET=${JWT_REFRESH}
INTERNAL_SERVICE_TOKEN=${INTERNAL_TOKEN}
POSTGRES_DB=cloudops
POSTGRES_USER=cloudops_admin
POSTGRES_PASSWORD=${DB_PASS}
DATABASE_URL=postgresql://cloudops_admin:${DB_PASS}@postgres:5432/cloudops
REDIS_URL=redis://redis:6379
KAFKA_ENABLED=false
SIMULATOR_ENABLED=true
SIMULATOR_INTERVAL_MS=10000
EMAIL_PROVIDER=mock
AWS_REGION=${EC2_REGION}
AWS_INSTANCE_ID=${EC2_INSTANCE_ID}
AWS_CLOUDWATCH_ENABLED=false
AWS_S3_REPORTS_ENABLED=false
EOF
  chmod 600 .env
  echo "Generated hardened .env for EC2 IP ${EC2_PUBLIC_IP} (Instance: ${EC2_INSTANCE_ID:-local})"
else
  echo "Existing .env preserved."
fi

echo "=== [5/6] Building & Starting CloudOps Command Center Containers ==="
sudo docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build

echo "=== [6/6] Waiting for Health Checks & Running 10-Service Smoke Test ==="
sleep 15
sudo docker compose ps
python3 scripts/smoke_test.py --host 127.0.0.1 || true

echo ""
echo "================================================================="
echo " CloudOps Command Center Deployed!"
echo " Frontend Dashboard : http://${EC2_PUBLIC_IP}"
echo " API Gateway Health : http://${EC2_PUBLIC_IP}/api/v1/gateway/health-summary"
echo "================================================================="
