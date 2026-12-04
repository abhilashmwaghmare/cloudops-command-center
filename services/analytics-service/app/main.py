"""FastAPI application entrypoint for Service 9: Analytics & Reporting Service."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.core.config import settings
from app.services.analytics_engine import (
    compute_availability_percent,
    compute_deployment_stats,
    compute_mttr_minutes,
)

app = FastAPI(
    title="CloudOps Analytics & Reporting Service",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "service": settings.service_name,
        "appMode": settings.app_mode,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/ready")
def ready() -> dict[str, str]:
    return {"status": "ready", "service": settings.service_name}


@app.get("/metrics")
def metrics() -> Response:
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.get("/api/v1/analytics/summary")
def analytics_summary() -> dict[str, object]:
    dep = compute_deployment_stats(["SUCCEEDED", "SUCCEEDED", "SUCCEEDED", "ROLLED_BACK"])
    return {
        "service": settings.service_name,
        "appMode": settings.app_mode,
        "dataSource": "SIMULATED" if settings.app_mode == "LOCAL_MODE" else "HYBRID",
        "availabilityPercent": compute_availability_percent(998, 1000),
        "mttrMinutes": compute_mttr_minutes([420, 780, 540]),
        "deploymentSuccessRatePercent": dep.success_rate_percent,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
    }
