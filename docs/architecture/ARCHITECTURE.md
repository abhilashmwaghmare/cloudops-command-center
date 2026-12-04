# System Architecture — CloudOps Command Center

## 1. Architectural Vision

CloudOps Command Center is a real-time cloud operations and SRE platform modeled on Datadog, Grafana, AWS CloudWatch, and Jira Service Management. It separates business domains across **10 independently deployable microservices** coordinated through an **API Gateway**, **PostgreSQL schema isolation**, **Redis Pub/Sub**, optional **Apache Kafka**, and **WebSockets (Socket.IO)**.

## 2. High-Level System Diagram

![CloudOps Command Center — Real-Time Microservices Architecture](./images/cloudops-system-architecture.jpg)

```mermaid
flowchart TB
    subgraph ClientLayer["Client Layer"]
        User["DevOps / SRE Engineer / Instructor"]
        UI["React 18 + TypeScript + Vite SPA\nTailwind + shadcn/ui + Recharts + Socket.IO"]
    end

    subgraph EdgeLayer["Edge & Ingress"]
        Nginx["Nginx Reverse Proxy\nTLS / Static SPA / Proxy"]
        GW["Service 1: API Gateway (:8000)\nJWT Verify, Rate Limit, Validation, Routing, Tracing"]
    end

    subgraph ServicesLayer["Domain Microservices (Independent Containers)"]
        Auth["Service 2: Auth (:8001)\nLogin, Register, JWT, Refresh, RBAC"]
        Users["Service 3: User Mgmt (:8002)\nProfiles, Teams, Roles, Permissions"]
        Mon["Service 4: Infra Monitoring (:8003)\nSimulator Engine, Health, CloudWatch"]
        Alert["Service 5: Alert Mgmt (:8004)\nThreshold Rules, Evaluation, Ack/Resolve"]
        Deploy["Service 6: Deployment Mgmt (:8005)\nReleases, Approvals, Rollbacks"]
        Inc["Service 7: Incident Mgmt (:8006)\nTriage, Assignment, Timeline, Notes"]
        Log["Service 8: Log Mgmt (:8007)\nStructured Logs, Filters, Request ID"]
        Analytics["Service 9: Analytics & Reports (:8008)\nPython FastAPI, SLOs, KPIs, S3 Export"]
        Notif["Service 10: Notification (:8009)\nSocket.IO Hub, In-App, Email, Consumers"]
    end

    subgraph DataLayer["Data & Messaging Layer"]
        PG[("PostgreSQL 16\n9 Isolated Schemas")]
        Redis[("Redis 7\nRate Limiting, Cache, Pub/Sub")]
        Kafka[("Apache Kafka (Profile: kafka)\nDurable Event Topics")]
    end

    subgraph CloudLayer["Optional AWS Integration (APP_MODE=AWS_MODE)"]
        CW["AWS CloudWatch\n(Real EC2 Metrics - Opt-in)"]
        S3["Amazon S3\n(Report Exports - Opt-in)"]
        ECR["Amazon ECR\n(Container Registry - Opt-in)"]
        IAM["IAM Instance Role\n(Least Privilege)"]
    end

    subgraph ObsLayer["Observability Stack (Profile: observability)"]
        Prom["Prometheus (:9090)"]
        Graf["Grafana (:3001)"]
        Loki["Loki (:3100)"]
        AM["Alertmanager (:9093)"]
    end

    User --> UI --> Nginx
    Nginx -->|/api/v1/* & /socket.io| GW
    GW --> Auth & Users & Mon & Alert & Deploy & Inc & Log & Analytics
    GW <-->|WS Proxy| Notif

    Auth & Users & Mon & Alert & Deploy & Inc & Log & Analytics & Notif --> PG
    GW & Mon & Alert & Deploy & Inc & Notif <--> Redis
    Mon & Alert & Deploy & Inc & Log & Notif <--> Kafka

    Mon -.->|IAM Role + Opt-in| CW
    Analytics -.->|IAM Role + Opt-in| S3
    IAM -.-> Mon & Analytics

    Prom -->|Scrape /metrics| GW & ServicesLayer
    Prom --> AM
    Graf --> Prom & Loki
```

## 3. End-to-End Real-Time Incident Scenario Flow

![CloudOps Command Center — Real-Time Failure to Recovery Workflow](./images/cloudops-realtime-incident-flow.jpg)

When the `payment-service` (or any monitored service) fails during a live demo or real event:

```mermaid
sequenceDiagram
    participant Sim as Monitoring Service (:8003)
    participant Bus as Redis Pub/Sub / Kafka
    participant Alert as Alert Service (:8004)
    participant Log as Log Service (:8007)
    participant Inc as Incident Service (:8006)
    participant Notif as Notification Service (:8009)
    participant UI as React Dashboard (Socket.IO)

    Sim->>Bus: Emit metric.ingested (status=UNHEALTHY, error_rate=42%, data_source=SIMULATED)
    Sim->>Log: Emit ERROR log with correlation request_id
    Bus->>Alert: Evaluate alert rules against metric payload
    Alert->>Alert: Create CRITICAL alert (OPEN)
    Alert->>Bus: Emit alert.triggered
    Bus->>Notif: Consume alert.triggered & metric.ingested
    Notif->>UI: Push live WebSocket events (metrics:update, alert:new, notification:new)
    UI->>Log: Engineer filters ERROR logs by service & request_id
    UI->>Inc: Engineer creates/investigates incident, assigns owner, adds timeline updates
    Inc->>Bus: Emit incident.updated
    Bus->>Notif: Broadcast incident:update to connected clients
    UI->>Sim: Engineer triggers Recovery scenario (or deploys rollback via Deployment Service)
    Sim->>Bus: Emit healthy metrics
    Alert->>Alert: Resolve alert & emit alert.resolved
    Notif->>UI: Dashboard updates service status to HEALTHY in real time
```

## 4. Dual-Transport Event Bus Design

To support lightweight student laptops (`LOCAL_MODE`) and full enterprise streaming (`--profile kafka`) without code duplication:

- Every service uses a shared event bus adapter (`shared/event-bus/`).
- **Redis Pub/Sub** is always active for low-latency live fan-out to WebSockets and intra-cluster updates.
- **Apache Kafka** is enabled when `KAFKA_ENABLED=true`. Publishers dual-write durable domain events to Kafka topics (`cloudops.metrics`, `cloudops.alerts`, `cloudops.deployments`, `cloudops.incidents`, `cloudops.logs`, `cloudops.notifications`), and consumers (Alert Service, Notification Service, Log Service) join Kafka consumer groups with at-least-once processing.

## 5. Execution Modes & Metric Provenance

| Attribute | `LOCAL_MODE` | `AWS_MODE` |
|-----------|--------------|------------|
| AWS Credentials | Never required | EC2 IAM Instance Profile only (zero static keys) |
| Simulated Microservice Metrics | Enabled (`data_source: "SIMULATED"`) | Enabled (`data_source: "SIMULATED"`) |
| Real AWS EC2 Metrics | Disabled | Opt-in (`AWS_CLOUDWATCH_ENABLED=true`, `data_source: "AWS_CLOUDWATCH"`) |
| Report Archiving | Local filesystem / DB | Opt-in S3 (`AWS_S3_REPORTS_ENABLED=true`) |
| UI Labeling | Explicit `SIMULATED` badge on every simulated widget | Separate `AWS LIVE` vs `SIMULATED` badges |

## 6. Pinned Technology Stack

| Layer | Technology | Pinned Version | Rationale |
|-------|------------|----------------|-----------|
| Frontend | React / TypeScript / Vite | React `18.3.1`, TS `5.6.3`, Vite `5.4.10` | Fast builds, strict typing, broad ecosystem stability |
| UI Styling | Tailwind CSS / shadcn-style Radix UI / Recharts | Tailwind `3.4.14`, Lucide `0.453.0`, Recharts `2.13.0` | Accessible dark-first enterprise SaaS charts & primitives |
| Real-Time Client | Socket.IO Client | `4.8.0` | Automatic reconnection, room subscriptions, fallback |
| Node Microservices | Node.js LTS / Express / TypeScript | Node `20.18.0-alpine`, Express `4.21.1`, Zod `3.23.8` | Mature LTS, low memory footprint, runtime schema validation |
| Python Microservice | Python / FastAPI / Uvicorn / Pydantic | Python `3.12-slim`, FastAPI `0.115.4`, Pydantic `2.9.2` | Polyglot analytics engine with auto OpenAPI docs |
| Database | PostgreSQL / `pg` / `asyncpg` | PostgreSQL `16.4-alpine` | Schema-per-service isolation, JSONB, strong indexing |
| Cache & Pub/Sub | Redis / `ioredis` | Redis `7.4.1-alpine`, `ioredis 5.4.1` | Fast rate limiting, revocation list, real-time pub/sub |
| Streaming (Optional) | Apache Kafka (KRaft) / `kafkajs` | `apache/kafka:3.8.0`, `kafkajs 2.2.4` | Zero-Zookeeper Kafka for classroom demos |
| Observability | Prometheus / Grafana / Loki / Alertmanager | Prom `v2.55.0`, Grafana `11.3.0`, Loki `3.2.0`, AM `v0.27.0` | Full MELT observability stack |
| Infrastructure | Docker / Kubernetes / Helm / Terraform | K8s `1.30+`, Helm `v3`, Terraform `>= 1.9.0` | Industry-standard cloud-native delivery |
