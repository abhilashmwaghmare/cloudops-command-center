# CloudOps Command Center

An enterprise-grade, real-time cloud operations, observability, deployment, and incident management platform built with **10 independent microservices**, **React + TypeScript**, **Node.js + Express**, **Python FastAPI**, **PostgreSQL**, **Redis**, **Apache Kafka (optional profile)**, **Docker Compose**, **Kubernetes + Helm**, **Terraform**, **GitHub Actions CI/CD**, and **Prometheus + Grafana + Loki + Alertmanager**.

Designed for both **real-world architectural demonstration** and **10-day hands-on DevOps/SRE classroom training** in two execution modes:
- `APP_MODE=LOCAL_MODE` — runs completely offline/locally via Docker Compose with zero AWS account or paid services required.
- `APP_MODE=AWS_MODE` — deploys a cost-controlled stack onto AWS EC2 using IAM roles, with opt-in CloudWatch metrics, S3 report exports, and ECR image hosting.

---

## Architecture & UI Showcase

### System Architecture Blueprint
![CloudOps Command Center — Real-Time Microservices Architecture](./docs/architecture/images/cloudops-system-architecture.jpg)

### Enterprise Dashboard UI
![CloudOps Command Center — Enterprise Dashboard UI](./docs/architecture/images/cloudops-dashboard-ui.jpg)

### Real-Time Service Failure-to-Recovery Workflow
![CloudOps Command Center — Real-Time Failure to Recovery Workflow](./docs/architecture/images/cloudops-realtime-incident-flow.jpg)

---

## Architecture Overview

```mermaid
flowchart TB
    Browser["Web Browser (React + TypeScript + Socket.IO)"]

    subgraph Edge["Edge & Entry"]
        Frontend["Frontend UI (Nginx / Vite :3000)"]
        Gateway["1. API Gateway (Node/TS :8000)\nAuth, Rate Limit, Proxy, Validation"]
    end

    subgraph CoreServices["Core Microservices"]
        Auth["2. Auth Service (:8001)\nJWT, Refresh, RBAC"]
        Users["3. User Service (:8002)\nProfiles, Teams, Roles"]
        Monitoring["4. Monitoring Service (:8003)\nMetrics Engine, Simulator, CloudWatch"]
        Alerts["5. Alert Service (:8004)\nRules, Thresholds, Lifecycle"]
        Deployments["6. Deployment Service (:8005)\nReleases, Approvals, Rollbacks"]
        Incidents["7. Incident Service (:8006)\nTriage, Timeline, Resolution"]
        Logs["8. Log Service (:8007)\nStructured Logs, Search, Correlation"]
        Analytics["9. Analytics Service (Python FastAPI :8008)\nSLOs, KPIs, Reports"]
        Notifications["10. Notification Service (:8009)\nWebSockets, In-App, Email"]
    end

    subgraph DataBus["Data & Event Backbone"]
        PG[("PostgreSQL 16\n(Per-Service Schemas)")]
        Redis[("Redis 7\n(Cache, Rate Limit, Pub/Sub)")]
        Kafka[("Apache Kafka (Optional Profile)\nEvent Streaming")]
    end

    subgraph Observability["Observability Stack"]
        Prom["Prometheus (:9090)"]
        Grafana["Grafana (:3001)"]
        Loki["Loki (:3100)"]
        AlertMgr["Alertmanager (:9093)"]
    end

    Browser -->|HTTPS / REST| Frontend
    Browser -->|REST /api/v1/*| Gateway
    Browser <-->|WebSocket Socket.IO| Gateway

    Gateway --> Auth
    Gateway --> Users
    Gateway --> Monitoring
    Gateway --> Alerts
    Gateway --> Deployments
    Gateway --> Incidents
    Gateway --> Logs
    Gateway --> Analytics
    Gateway <--> Notifications

    Auth & Users & Monitoring & Alerts & Deployments & Incidents & Logs & Analytics & Notifications --> PG
    Gateway & Monitoring & Alerts & Deployments & Incidents & Notifications <--> Redis
    Monitoring & Alerts & Deployments & Incidents & Logs & Notifications <--> Kafka

    Prom -->|Scrape /metrics| Gateway
    Prom -->|Scrape /metrics| CoreServices
    Prom --> AlertMgr
    Grafana --> Prom
    Grafana --> Loki
```

---

## The 10 Independent Microservices

| # | Service | Path | Tech Stack | Port | DB Schema |
|---|---------|------|-----------|------|-----------|
| 1 | API Gateway | `services/api-gateway` | Node.js 20, Express 4, TypeScript | `8000` | Stateless (Redis) |
| 2 | Authentication Service | `services/auth-service` | Node.js 20, Express 4, TypeScript | `8001` | `auth` |
| 3 | User Management Service | `services/user-service` | Node.js 20, Express 4, TypeScript | `8002` | `users` |
| 4 | Infrastructure Monitoring Service | `services/monitoring-service` | Node.js 20, Express 4, TypeScript | `8003` | `monitoring` |
| 5 | Alert Management Service | `services/alert-service` | Node.js 20, Express 4, TypeScript | `8004` | `alerts` |
| 6 | Deployment Management Service | `services/deployment-service` | Node.js 20, Express 4, TypeScript | `8005` | `deployments` |
| 7 | Incident Management Service | `services/incident-service` | Node.js 20, Express 4, TypeScript | `8006` | `incidents` |
| 8 | Log Management Service | `services/log-service` | Node.js 20, Express 4, TypeScript | `8007` | `logs` |
| 9 | Analytics & Reporting Service | `services/analytics-service` | Python 3.12, FastAPI, SQLAlchemy | `8008` | `analytics` |
| 10 | Notification Service | `services/notification-service` | Node.js 20, Express 4, Socket.IO | `8009` | `notifications` |

---

## Execution Modes

| Setting | `LOCAL_MODE` (Default) | `AWS_MODE` |
|---------|------------------------|------------|
| AWS Account Required | No | Yes (EC2 + IAM Role) |
| Metrics Source | Simulation Engine (`SIMULATED`) | CloudWatch (`AWS_CLOUDWATCH`, opt-in) + Simulation Engine (`SIMULATED`) |
| Database | Local PostgreSQL container | PostgreSQL container on EC2 (or optional RDS) |
| Event Bus | Redis Pub/Sub (+ optional Kafka profile) | Redis Pub/Sub (+ optional Kafka profile) |
| Report Storage | Local volume | Optional S3 bucket (`AWS_S3_REPORTS_ENABLED=true`) |

---

## Documentation Map

- **Architecture**: `docs/architecture/ARCHITECTURE.md`
- **Service Boundaries & Contracts**: `docs/architecture/SERVICE_BOUNDARIES.md`
- **Database Design**: `docs/architecture/DATABASE_DESIGN.md`
- **Implementation Roadmap**: `docs/architecture/ROADMAP.md`
- **API Reference**: `docs/api/README.md`
- **Deployment Guides**: `docs/deployment/README.md`
- **10-Day Classroom Training Curriculum**: `docs/training/README.md`

---

## Quick Start (Once Full Stack Is Built)

```bash
# 1. Copy local environment configuration
cp .env.local.example .env

# 2. Start lightweight mode (Frontend + 10 services + PostgreSQL + Redis)
docker compose up -d --build

# 3. Start full mode including Kafka and Observability stack
docker compose --profile kafka --profile observability up -d --build
```
