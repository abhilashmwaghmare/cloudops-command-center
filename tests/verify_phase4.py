"""Phase 4 Verification Suite (Remaining 5 Microservices: Services 6-10)."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(rel: str) -> str:
    path = ROOT / rel
    assert path.is_file(), f"Missing file: {rel}"
    return path.read_text(encoding="utf-8")


def verify_deployment_service() -> None:
    routes = read("services/deployment-service/src/routes/deployments.routes.ts")
    for ep in ("/api/v1/deployments", "/api/v1/deployments/:id/approve", "/api/v1/deployments/:id/reject", "/api/v1/deployments/:id/rollback"):
        assert ep in routes, f"deployment-service missing {ep}"
    repo = read("services/deployment-service/src/repositories/deployments.repository.ts")
    assert "deployments.deployments" in repo and "deployments.deployment_approvals" in repo
    assert not re.search(r"\b(auth|users|monitoring|alerts|incidents)\.", repo), "deployment-service violated schema isolation"


def verify_incident_service() -> None:
    routes = read("services/incident-service/src/routes/incidents.routes.ts")
    for ep in ("/api/v1/incidents", "/api/v1/incidents/:id/assign", "/api/v1/incidents/:id/status", "/api/v1/incidents/:id/timeline", "/api/v1/incidents/:id/resolve"):
        assert ep in routes, f"incident-service missing {ep}"
    repo = read("services/incident-service/src/repositories/incidents.repository.ts")
    assert "incidents.incidents" in repo and "incidents.incident_timeline" in repo and "incidents.incident_notes" in repo
    assert not re.search(r"\b(auth|users|monitoring|alerts|deployments)\.", repo), "incident-service violated schema isolation"


def verify_log_service() -> None:
    routes = read("services/log-service/src/routes/logs.routes.ts")
    for ep in ("/api/v1/logs", "/api/v1/logs/stats", "/api/v1/audit-logs"):
        assert ep in routes, f"log-service missing {ep}"
    repo = read("services/log-service/src/repositories/logs.repository.ts")
    assert "logs.application_logs" in repo and "logs.audit_logs" in repo and "request_id" in repo and "trace_id" in repo


def verify_analytics_service() -> None:
    main_py = read("services/analytics-service/app/main.py")
    for ep in (
        "/api/v1/analytics/summary",
        "/api/v1/analytics/availability",
        "/api/v1/analytics/deployments",
        "/api/v1/analytics/incidents",
        "/api/v1/analytics/resources",
        "/api/v1/analytics/api-performance",
        "/api/v1/reports",
        "/api/v1/reports/{report_id}/export",
    ):
        assert ep in main_py, f"analytics-service missing {ep}"
    eng = read("services/analytics-service/app/services/analytics_engine.py")
    assert "maybe_archive_report_to_s3" in eng and "serialize_report_csv" in eng


def verify_notification_service() -> None:
    routes = read("services/notification-service/src/routes/notifications.routes.ts")
    for ep in ("/api/v1/notifications", "/api/v1/notifications/:id/read", "/api/v1/notifications/read-all", "/api/v1/notifications/preferences", "/api/v1/notifications/dispatch"):
        assert ep in routes, f"notification-service missing {ep}"
    hub = read("services/notification-service/src/services/socket.hub.ts")
    assert "SocketIOServer" in hub and "cloudops:global" in hub
    svc = read("services/notification-service/src/services/notifications.service.ts")
    for ws_evt in ("metrics:update", "service:health", "alert:new", "deployment:updated", "incident:updated", "log:new", "notification:new"):
        assert ws_evt in svc, f"notification-service missing WebSocket broadcast {ws_evt}"


def main() -> int:
    for label, fn in (
        ("Service 6: deployment-service", verify_deployment_service),
        ("Service 7: incident-service", verify_incident_service),
        ("Service 8: log-service", verify_log_service),
        ("Service 9: analytics-service (Python FastAPI)", verify_analytics_service),
        ("Service 10: notification-service (Socket.IO + Email)", verify_notification_service),
    ):
        fn()
        print(f"[PASS] {label}")

    print("\nALL PHASE 4 VERIFICATION CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
