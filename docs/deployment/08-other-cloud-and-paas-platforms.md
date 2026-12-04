# 08 — Other Deployment Platforms & Post-Deployment Verification

Beyond Docker Compose, EC2, Terraform, Jenkins, GitHub Actions, Kubernetes/Helm, ECS, and ArgoCD, **CloudOps Command Center** is container-native and can be deployed on several additional platforms depending on budget and operational preference.

---

## 1. Docker Swarm (Lightweight Multi-Node Clustering)

Ideal for teams that want multi-node high availability and rolling updates without Kubernetes complexity.

### Step-by-Step Deployment
1. **Initialize Swarm on Manager Node**:
   ```bash
   docker swarm init --advertise-addr <MANAGER_PRIVATE_IP>
   ```
2. **Join Worker Nodes** (run the printed `docker swarm join` command on each worker).
3. **Create Encrypted Docker Secrets**:
   ```bash
   printf "strong-db-password" | docker secret create cloudops_db_password -
   printf "strong-jwt-access-secret-min-32-chars" | docker secret create cloudops_jwt_access -
   ```
4. **Deploy the Stack**:
   ```bash
   docker stack deploy -c docker-compose.yml -c infrastructure/docker/docker-compose.swarm.yml cloudops
   ```
5. **Inspect, Scale & Roll Back**:
   ```bash
   docker stack services cloudops
   docker service scale cloudops_api-gateway=3
   docker service rollback cloudops_monitoring-service
   ```

---

## 2. AWS Lightsail (Lowest-Cost Classroom Hosting)

Best when an instructor wants predictable flat monthly pricing without configuring VPC/route tables manually.

1. Create an **Ubuntu 24.04 LTS** Lightsail instance (4 GB RAM / 2 vCPU plan).
2. Open ports **80** and **443** in the Lightsail Networking firewall (keep SSH port **22** restricted to your IP).
3. Install Docker & Compose (`curl -fsSL https://get.docker.com | sudo sh`).
4. Clone the repository, copy `.env.local.example` -> `.env`, replace default JWT/DB secrets, set `CORS_ORIGINS=http://<STATIC_IP>`, and run:
   ```bash
   docker compose up -d --build
   ```

---

## 3. AWS App Runner / Elastic Beanstalk (Managed AWS PaaS)

- **AWS App Runner**: Best for deploying individual stateless HTTP services (`frontend`, `api-gateway`, `analytics-service`) directly from Amazon ECR with automatic HTTPS and autoscaling, backed by a VPC Connector to RDS PostgreSQL and ElastiCache Redis.
- **AWS Elastic Beanstalk (Docker Multi-Container)**: Package `docker-compose.yml` into a deployment zip, upload to Beanstalk, and let Beanstalk manage EC2 provisioning, ALB health checks, and rolling upgrades.

---

## 4. Hybrid Zero-Ops PaaS (Vercel/Netlify + Render / Railway / Fly.io)

Great for student portfolios where you want public HTTPS URLs quickly without maintaining Linux VMs:

### Step 1: Deploy Managed PostgreSQL & Redis
Provision a managed PostgreSQL 16 database and Redis 7 instance on **Render**, **Railway**, **Neon/Supabase + Upstash**, or **Fly.io**, and run the SQL migrations in `database/migrations/`.

### Step 2: Deploy the 10 Backend Microservices
- On **Render / Railway / Fly.io**, point each service to its respective Dockerfile (`services/<service-name>/Dockerfile`).
- Configure private internal service URLs (`AUTH_SERVICE_URL`, `MONITORING_SERVICE_URL`, etc.), `DATABASE_URL`, `REDIS_URL`, `JWT_*`, and `APP_MODE=LOCAL_MODE`.

### Step 3: Deploy the React Frontend on Vercel or Netlify
- Set root directory to `frontend/`, build command `npm run build`, output directory `dist`.
- Set environment variables:
  - `VITE_API_BASE_URL=https://<YOUR_API_GATEWAY_DOMAIN>/api/v1`
  - `VITE_WS_URL=https://<YOUR_API_GATEWAY_DOMAIN>`
  - `VITE_APP_MODE=LOCAL_MODE`

---

## 5. Universal Post-Deployment Verification & Live SRE Demo Checklist

Run this checklist after deploying on **any** platform above:

### 5.1 Automated 10-Service Health & Smoke Verification
```bash
python3 scripts/smoke_test.py --base-url <YOUR_API_GATEWAY_URL>
```
Confirm:
- All 10 microservices return `200 OK` on `/health` and `/ready`.
- Login returns valid JWT access + refresh tokens.
- Protected endpoints reject unauthenticated requests (`401`) and enforce RBAC (`403`).

### 5.2 Live End-to-End Incident Workflow Walkthrough
1. Sign in to the web dashboard and open **Executive Overview** (`/`).
2. Confirm simulated metrics display clear **`SIMULATED`** badges (and **`AWS LIVE`** badges separately if `AWS_CLOUDWATCH_ENABLED=true`).
3. Open **Instructor Demo Control Panel** (`/demo-control`) and trigger **`SERVICE_FAILURE`** on `payment-service`.
4. Verify in real time (without manual page refresh):
   - Service health flips to `UNHEALTHY` via WebSocket (`metrics:update`).
   - **Alert Centre** (`/alerts`) generates a `CRITICAL` alert and pushes a toast/in-app notification.
   - **Application Logs** (`/logs`) shows correlated `ERROR` logs filterable by service and `request_id`.
   - **Incident Management** (`/incidents`) allows creating an incident, assigning an engineer, adding timeline updates, and saving resolution notes.
5. Trigger **`RECOVERY`** (or execute a rollback in **Deployment Management** `/deployments`).
6. Confirm the alert resolves and **Executive Overview** verifies healthy recovery.

### 5.3 Observability Verification (When Observability Profile/Stack Is Enabled)
- **Prometheus**: Verify all 10 scrape targets show `UP` under `/targets`.
- **Grafana**: Verify all 4 pre-provisioned dashboards render real metrics (Application Monitoring, Microservices Health, Infrastructure, API Performance).
- **Loki**: Query `{service="monitoring-service"} |= "ERROR"` in Grafana Explore.
- **Alertmanager**: Verify high CPU / service-down rules appear active.
