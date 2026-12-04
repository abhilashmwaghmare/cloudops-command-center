# 01 — Local Setup, Docker & Docker Compose Deployment (`LOCAL_MODE`)

This guide walks step by step through running **CloudOps Command Center** on a local workstation using **Docker** and **Docker Compose** with **zero AWS account or paid services required**.

---

## 1. Prerequisites

Install and verify the following tools:

| Tool | Minimum Version | Verification Command |
|------|-----------------|----------------------|
| Git | `2.40+` | `git --version` |
| Docker Desktop / Docker Engine | `24.0+` (with Compose v2) | `docker --version` and `docker compose version` |
| Node.js (optional for bare-metal dev) | `20.18.x` LTS | `node -v` and `npm -v` |
| Python (for tests & smoke scripts) | `3.12+` | `python --version` |

**Recommended machine resources for Docker Desktop**:
- **Lightweight Mode** (Frontend + 10 services + PostgreSQL + Redis): 4 GB RAM, 2 vCPU.
- **Full Enterprise Mode** (+ Kafka + Prometheus + Grafana + Loki + Alertmanager): 8 GB RAM, 4 vCPU.

---

## 2. Step-by-Step Local Deployment

### Step 1: Clone the Repository
```bash
git clone <YOUR_GITHUB_REPO_URL> cloudops-command-center
cd cloudops-command-center
```

### Step 2: Configure Environment (`LOCAL_MODE`)
Copy the local template to `.env` (never commit `.env` to Git):
```bash
# Linux / macOS / Git Bash
cp .env.local.example .env

# Windows PowerShell
Copy-Item .env.local.example .env
```
Confirm these key values in `.env`:
```env
APP_MODE=LOCAL_MODE
KAFKA_ENABLED=false
SIMULATOR_ENABLED=true
AWS_CLOUDWATCH_ENABLED=false
AWS_S3_REPORTS_ENABLED=false
```

### Step 3: Validate Repository Contracts
```bash
python tests/verify_phase1.py
```

### Step 4: Build & Start Containers

#### Option A — Lightweight Mode (Recommended for Everyday Dev & Laptops)
Starts Frontend (`3000`), all 10 microservices (`8000`–`8009`), PostgreSQL (`5432`), and Redis (`6379`). Events flow via Redis Pub/Sub.
```bash
docker compose up -d --build
```

#### Option B — Full Mode with Apache Kafka
Enable Kafka in `.env` (`KAFKA_ENABLED=true`), then launch the `kafka` profile:
```bash
docker compose --profile kafka up -d --build
```

#### Option C — Full Mode with Observability Stack (Prometheus, Grafana, Loki, Alertmanager)
```bash
docker compose --profile observability up -d --build
```

#### Option D — Complete Enterprise Stack (Kafka + Observability)
```bash
docker compose --profile kafka --profile observability up -d --build
```

### Step 5: Verify Container Health
Wait 20–40 seconds for database initialization and health checks, then verify:
```bash
docker compose ps
```
All services should report `Up (healthy)`.

### Step 6: Run Automated 10-Service Smoke Tests
```bash
python scripts/smoke_test.py --base-url http://localhost:8000
```
Or check individual health endpoints:
```bash
curl -s http://localhost:8000/health   # API Gateway
curl -s http://localhost:8001/health   # Auth Service
curl -s http://localhost:8002/health   # User Service
curl -s http://localhost:8003/health   # Monitoring Service
curl -s http://localhost:8004/health   # Alert Service
curl -s http://localhost:8005/health   # Deployment Service
curl -s http://localhost:8006/health   # Incident Service
curl -s http://localhost:8007/health   # Log Service
curl -s http://localhost:8008/health   # Analytics Service (Python FastAPI)
curl -s http://localhost:8009/health   # Notification Service (Socket.IO)
```

---

## 3. Service & Dashboard URLs

| Component | URL | Notes |
|-----------|-----|-------|
| Frontend Web UI | `http://localhost:3000` | Dark mode default; simulated widgets badged `SIMULATED` |
| API Gateway | `http://localhost:8000/api/v1` | Central REST & WebSocket entry point |
| FastAPI Swagger UI | `http://localhost:8008/docs` | Interactive OpenAPI docs for Analytics Service |
| Prometheus | `http://localhost:9090` | Active with `--profile observability` |
| Grafana | `http://localhost:3001` | Active with `--profile observability` (4 pre-provisioned dashboards) |
| Loki | `http://localhost:3100/ready` | Active with `--profile observability` |
| Alertmanager | `http://localhost:9093` | Active with `--profile observability` |

---

## 4. Building & Pushing Individual Multi-Stage Docker Images

Every service uses a multi-stage, non-root Dockerfile with built-in `HEALTHCHECK`.

```bash
# Build an individual service tagged with Git commit SHA
# (Node.js services use repo root context `.` to include shared/node; frontend & Python service use their own folder)
GIT_SHA=$(git rev-parse --short HEAD)
docker build -f services/api-gateway/Dockerfile -t cloudops/api-gateway:${GIT_SHA} .
docker build -t cloudops/analytics-service:${GIT_SHA} services/analytics-service
docker build -t cloudops/frontend:${GIT_SHA} frontend

# Inspect non-root user execution
docker run --rm cloudops/api-gateway:${GIT_SHA} id
```

---

## 5. Day-2 Docker Compose Operations

```bash
# Stream logs for all services
docker compose logs -f

# Stream logs for specific services
docker compose logs -f api-gateway monitoring-service alert-service

# Rebuild and restart a single changed service without stopping Postgres/Redis
docker compose up -d --build --no-deps monitoring-service

# Execute psql inside PostgreSQL container
docker compose exec postgres psql -U cloudops_admin -d cloudops -c "\dn"

# Check Redis connectivity
docker compose exec redis redis-cli ping

# Stop all containers (preserves database volumes)
docker compose --profile kafka --profile observability down

# Full clean reset (DESTROYS local DB & Grafana data volumes)
docker compose --profile kafka --profile observability down -v
```

---

## 6. Common Errors & Troubleshooting

| Issue | Likely Cause | Fix |
|-------|--------------|-----|
| `Bind for 0.0.0.0:3000 failed: port is already allocated` | Another app uses port `3000` or `5432` | Change `FRONTEND_PORT` or `POSTGRES_PORT` in `.env` and restart |
| Service restarts in a loop on first boot | PostgreSQL still running initial schema scripts | Wait 15s and inspect `docker compose logs postgres` |
| WebSocket live updates not appearing | `VITE_WS_URL` mismatch or `notification-service` unhealthy | Check `docker compose ps notification-service` and browser console |
| High RAM usage on laptop | Running `kafka` + `observability` profiles simultaneously | Run lightweight mode (`docker compose up -d`) without heavy profiles |
