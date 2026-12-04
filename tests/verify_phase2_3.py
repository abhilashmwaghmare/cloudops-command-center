"""Phase 2 & 3 Verification Suite (First 5 Microservices)."""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(rel: str) -> str:
    path = ROOT / rel
    assert path.is_file(), f"Missing file: {rel}"
    return path.read_text(encoding="utf-8")


def verify_auth_service() -> None:
    routes = read("services/auth-service/src/routes/auth.routes.ts")
    for endpoint in ("/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout", "/api/v1/auth/me", "/api/v1/auth/verify"):
        assert endpoint in routes, f"auth-service missing route {endpoint}"
    svc = read("services/auth-service/src/services/auth.service.ts")
    assert "bcrypt.hash" in svc and "bcrypt.compare" in svc, "auth-service must hash & compare passwords via bcrypt"
    assert "revoked:jti:" in svc, "auth-service must blacklist revoked access token JTIs in Redis"
    repo = read("services/auth-service/src/repositories/auth.repository.ts")
    assert "auth.credentials" in repo and "auth.refresh_tokens" in repo
    assert not re.search(r"\b(users|monitoring|alerts|deployments|incidents|logs)\.", repo), "auth-service violated schema isolation"


def verify_api_gateway() -> None:
    routes = read("services/api-gateway/src/routes/gateway.routes.ts")
    for prefix in (
        "/api/v1/auth",
        "/api/v1/users",
        "/api/v1/teams",
        "/api/v1/roles",
        "/api/v1/monitoring",
        "/api/v1/services",
        "/api/v1/simulator",
        "/api/v1/alerts",
        "/api/v1/alert-rules",
        "/api/v1/deployments",
        "/api/v1/incidents",
        "/api/v1/logs",
        "/api/v1/analytics",
        "/api/v1/notifications",
        "/socket.io",
    ):
        assert prefix in routes, f"api-gateway missing proxy route {prefix}"
    assert "requireRoles(" in routes, "api-gateway must enforce RBAC guards"
    app_ts = read("services/api-gateway/src/app.ts")
    assert "rateLimit(" in app_ts and "helmet()" in app_ts and "correlationMiddleware" in app_ts


def verify_user_service() -> None:
    routes = read("services/user-service/src/routes/users.routes.ts")
    for ep in ("/api/v1/users", "/api/v1/users/:id/activity", "/api/v1/teams", "/api/v1/teams/:id/members", "/api/v1/roles", "/api/v1/roles/permissions"):
        assert ep in routes, f"user-service missing route {ep}"
    repo = read("services/user-service/src/repositories/users.repository.ts")
    assert "users.profiles" in repo and "users.teams" in repo and "users.roles" in repo
    assert not re.search(r"\b(auth|monitoring|alerts|deployments|incidents)\.", repo), "user-service violated schema isolation"


def verify_monitoring_service() -> None:
    sim = read("services/monitoring-service/src/services/simulator.engine.ts")
    for scenario in ("NORMAL", "HIGH_CPU", "HIGH_MEMORY", "HIGH_LATENCY", "SERVICE_FAILURE", "RECOVERY"):
        assert f"'{scenario}'" in sim, f"monitoring-service missing simulator scenario {scenario}"
    assert "dataSource: 'SIMULATED'" in sim, "Simulated metrics must be explicitly tagged SIMULATED"

    cw = read("services/monitoring-service/src/services/cloudwatch.adapter.ts")
    assert "AWS_CLOUDWATCH" in cw and "AWS_MODE" in cw and "AWS_CLOUDWATCH_ENABLED" in cw

    routes = read("services/monitoring-service/src/routes/monitoring.routes.ts")
    for ep in ("/api/v1/monitoring/overview", "/api/v1/monitoring/metrics", "/api/v1/monitoring/aws-cloudwatch", "/api/v1/services", "/api/v1/simulator/scenario", "/api/v1/simulator/reset"):
        assert ep in routes, f"monitoring-service missing route {ep}"


def verify_alert_service() -> None:
    routes = read("services/alert-service/src/routes/alerts.routes.ts")
    for ep in ("/api/v1/alerts", "/api/v1/alerts/:id/acknowledge", "/api/v1/alerts/:id/resolve", "/api/v1/alerts/webhook", "/api/v1/alert-rules"):
        assert ep in routes, f"alert-service missing route {ep}"
    svc = read("services/alert-service/src/services/alerts.service.ts")
    assert "cloudops:events:metrics" in svc and "notifications.dispatch" in svc and "autoResolveRuleAlert" in svc


def main() -> int:
    for name, fn in (
        ("Service 1: api-gateway", verify_api_gateway),
        ("Service 2: auth-service", verify_auth_service),
        ("Service 3: user-service", verify_user_service),
        ("Service 4: monitoring-service", verify_monitoring_service),
        ("Service 5: alert-service", verify_alert_service),
    ):
        fn()
        print(f"[PASS] {name}")

    print("\nALL PHASE 2 & 3 VERIFICATION CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
