# Visual Architecture & UI Showcase — CloudOps Command Center

This visual gallery presents the complete real-time microservices architecture, enterprise dark-mode SaaS dashboard design, and 8-step live incident-response workflow of **CloudOps Command Center**.

---

## 1. Real-Time 10-Microservices & DevOps Architecture

![CloudOps Command Center — Real-Time Microservices Architecture](./images/cloudops-system-architecture.jpg)

- **Edge Layer**: React 18 + TypeScript SPA (`:3000`) -> Nginx Reverse Proxy -> **1. API Gateway (`:8000`)** handling JWT verification, RBAC, sliding-window rate limiting, and correlation IDs.
- **Microservices Mesh**: 9 independent domain services (**Auth `:8001`**, **User Mgmt `:8002`**, **Infra Monitoring `:8003`**, **Alert Engine `:8004`**, **Deployment Mgmt `:8005`**, **Incident Mgmt `:8006`**, **Log Mgmt `:8007`**, **Analytics FastAPI `:8008`**, **Notification Socket.IO `:8009`**).
- **Data & Event Backbone**: PostgreSQL 16 (9 isolated per-service schemas), Redis 7 (cache, revocation list, Pub/Sub), and optional Apache Kafka KRaft event bus.
- **Observability & Cloud/DevOps**: Prometheus, Grafana, Loki, Alertmanager, Docker, Kubernetes/Helm, Terraform IaC, AWS EC2 + IAM + CloudWatch + S3, GitHub Actions & Jenkins.

---

## 2. Enterprise Dark-Mode Command Center UI

![CloudOps Command Center — Enterprise Dashboard UI](./images/cloudops-dashboard-ui.jpg)

- **Design System**: Dark-first SaaS interface inspired by Datadog, Grafana, Linear, and AWS Console, with explicit `LOCAL_MODE` and `SIMULATED DATA` provenance badges.
- **Real-Time Telemetry**: Live KPI cards, CPU & memory utilization area charts, API latency p95 spike tracking, Microservices Health Matrix, and live WebSocket Event Feed.

---

## 3. Real-Time Service Failure-to-Recovery Workflow

![CloudOps Command Center — Real-Time Failure to Recovery Workflow](./images/cloudops-realtime-incident-flow.jpg)

Demonstrates the end-to-end SRE workflow from `payment-service` failure injection -> Redis/Kafka streaming -> Alert Engine -> Socket.IO UI push -> `request_id` log investigation -> Incident Triage -> Rollback / Recovery -> Automated healthy verification.
