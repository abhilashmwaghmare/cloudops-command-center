# SRE Runbook: Microservice Outage & High Error Rate Recovery

- **Severity**: `P1` / `CRITICAL`
- **Owner**: Platform SRE On-Call
- **Triggering Alerts**: `ServiceUnhealthy`, `HighErrorRate`, `HighAPILatency`

## 1. Triage (First 2 Minutes)
1. Confirm affected service in **CloudOps Command Center -> Executive Overview** or Prometheus `/alerts`.
2. Check metric provenance badge (`SIMULATED` vs `AWS LIVE`).
3. Verify container/pod status:
   - Docker Compose: `docker compose ps` & `docker compose logs --tail=100 <service>`
   - Kubernetes: `kubectl get pods -n cloudops` & `kubectl describe pod <pod> -n cloudops`

## 2. Investigation (Minutes 2–5)
1. Open **Application Logs** (`/logs`), filter by `service=<affected-service>` and `severity=ERROR`.
2. Copy the failing `request_id` / `trace_id` to trace upstream/downstream failures across `api-gateway` and dependent services.
3. Create or open the linked incident in **Incident Management** (`/incidents`), assign the on-call owner, and log initial findings in the timeline.

## 3. Mitigation & Recovery
- **Bad Release Suspected**: Open **Deployment Management** (`/deployments`) and execute rollback to the last known-good version (or run `./scripts/rollback_ec2.sh <SHA>` / `helm rollback cloudops <REV> -n cloudops`).
- **Transient Crash / Exhausted Pool**: Restart the container (`docker compose restart <service>` or `kubectl rollout restart deployment/<service> -n cloudops`).
- **Classroom Demo Mode**: Use **Instructor Demo Control Panel** (`/demo-control`) -> **Trigger Recovery** to verify end-to-end healing.

## 4. Verification & Postmortem
1. Confirm `GET /health` and `GET /ready` return `200 OK` via `python3 scripts/smoke_test.py`.
2. Confirm alert transitions to `RESOLVED` and dashboard status returns to `HEALTHY`.
3. Record root cause and preventive actions in Incident Resolution Notes.
