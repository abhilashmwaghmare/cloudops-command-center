"""FastAPI application entrypoint for Service 9: Analytics & Reporting Service."""

from __future__ import annotations

import json
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import asyncpg
from fastapi import FastAPI, Header, HTTPException, Query, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from app.core.config import settings
from app.repositories.analytics_repo import AnalyticsRepository
from app.schemas.analytics import ReportRequestDTO
from app.services.analytics_engine import (
    maybe_archive_report_to_s3,
    serialize_report_csv,
)

repo = AnalyticsRepository(None)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        repo.pool = await asyncpg.create_pool(dsn=settings.database_url, min_size=1, max_size=5)
    except Exception:
        repo.pool = None
    yield
    if repo.pool:
        await repo.pool.close()


app = FastAPI(
    title="CloudOps Analytics & Reporting Service",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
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
async def analytics_summary() -> dict[str, Any]:
    availability = await repo.fetch_availability()
    deployments = await repo.fetch_deployment_summary()
    incidents = await repo.fetch_incident_stats()
    avg_avail = (
        round(sum(s["availability_percent"] for s in availability) / len(availability), 2)
        if availability
        else 100.0
    )
    return {
        "data": {
            "service": settings.service_name,
            "appMode": settings.app_mode,
            "dataSource": "SIMULATED" if settings.app_mode == "LOCAL_MODE" else "HYBRID",
            "availabilityPercent": avg_avail,
            "deployments": deployments,
            "incidents": incidents,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        }
    }


@app.get("/api/v1/analytics/availability")
async def analytics_availability() -> dict[str, Any]:
    return {"data": await repo.fetch_availability()}


@app.get("/api/v1/analytics/deployments")
async def analytics_deployments() -> dict[str, Any]:
    return {"data": await repo.fetch_deployment_summary()}


@app.get("/api/v1/analytics/incidents")
async def analytics_incidents() -> dict[str, Any]:
    return {"data": await repo.fetch_incident_stats()}


@app.get("/api/v1/analytics/resources")
async def analytics_resources() -> dict[str, Any]:
    rows = await repo.fetch_availability()
    resources = [
        {
            "service_key": r["service_key"],
            "avg_cpu_percent": r["avg_cpu_percent"],
            "avg_memory_percent": r["avg_memory_percent"],
            "data_source": r["data_source"],
        }
        for r in rows
    ]
    return {"data": resources}


@app.get("/api/v1/analytics/api-performance")
async def analytics_api_performance() -> dict[str, Any]:
    return {"data": await repo.fetch_api_performance()}


@app.get("/api/v1/reports")
async def list_reports() -> dict[str, Any]:
    return {"data": await repo.list_reports()}


@app.post("/api/v1/reports", status_code=201)
async def generate_report(
    body: ReportRequestDTO,
    x_user_email: str = Header(default="sre@cloudops.local"),
) -> dict[str, Any]:
    summary = (await analytics_summary())["data"]
    availability = await repo.fetch_availability()
    payload = {"summary": summary, "services": availability}
    storage_loc, s3_key = (
        maybe_archive_report_to_s3(str(uuid4()), payload) if body.export_to_s3 else ("LOCAL_DB", None)
    )
    saved = await repo.save_report(
        report_name=body.report_name,
        report_type=body.report_type,
        generated_by=x_user_email,
        storage_location=storage_loc,
        s3_object_key=s3_key,
        payload=payload,
    )
    return {"data": saved}


@app.get("/api/v1/reports/{report_id}/export")
async def export_report(report_id: str, fmt: str = Query(default="json", pattern="^(json|csv)$")) -> Response:
    record = await repo.get_report(report_id)
    if not record:
        raise HTTPException(status_code=404, detail="Report not found")
    payload = record["payload"]
    if isinstance(payload, str):
        payload = json.loads(payload)

    if fmt == "csv":
        csv_body = serialize_report_csv(payload.get("services", []))
        return Response(
            content=csv_body,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="cloudops-report-{report_id}.csv"'},
        )

    return Response(content=json.dumps(payload, indent=2), media_type="application/json")
