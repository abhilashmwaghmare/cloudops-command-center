"""PostgreSQL asyncpg read-only analytics & report persistence repository."""

from __future__ import annotations

import json
from typing import Any

import asyncpg

AVAILABILITY_QUERY = """
SELECT v.service_key, v.display_name, v.current_status, v.data_source,
       COALESCE(v.total_samples, 0) AS total_samples,
       COALESCE(v.availability_percent, 100.0)::float AS availability_percent,
       COALESCE(v.avg_cpu_percent, 0.0)::float AS avg_cpu_percent,
       COALESCE(v.avg_memory_percent, 0.0)::float AS avg_memory_percent,
       COALESCE(v.avg_latency_ms, 0.0)::float AS avg_latency_ms,
       COALESCE(v.avg_error_rate_percent, 0.0)::float AS avg_error_rate_percent,
       COALESCE(slo.availability_target, 99.9)::float AS availability_target
FROM analytics.v_service_availability v
LEFT JOIN analytics.slo_targets slo ON slo.service_key = v.service_key
ORDER BY v.service_key ASC;
"""

DEPLOYMENT_SUMMARY_QUERY = """
SELECT COALESCE(total_deployments, 0)::int AS total_deployments,
       COALESCE(succeeded_count, 0)::int AS succeeded_count,
       COALESCE(failed_count, 0)::int AS failed_count,
       COALESCE(rolled_back_count, 0)::int AS rolled_back_count,
       COALESCE(success_rate_percent, 100.0)::float AS success_rate_percent
FROM analytics.v_deployment_summary;
"""

INCIDENT_STATS_QUERY = """
SELECT COUNT(*)::int AS total_incidents,
       SUM(CASE WHEN status IN ('OPEN', 'INVESTIGATING', 'MITIGATED') THEN 1 ELSE 0 END)::int AS active_incidents,
       SUM(CASE WHEN status IN ('RESOLVED', 'POSTMORTEM') THEN 1 ELSE 0 END)::int AS resolved_incidents,
       COALESCE(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))) FILTER (WHERE resolved_at IS NOT NULL), 0)::float AS avg_resolve_seconds,
       COALESCE(AVG(EXTRACT(EPOCH FROM (acknowledged_at - created_at))) FILTER (WHERE acknowledged_at IS NOT NULL), 0)::float AS avg_ack_seconds
FROM incidents.incidents;
"""

API_PERF_QUERY = """
SELECT ms.service_key,
       ROUND(AVG(snap.latency_ms)::numeric, 2)::float AS avg_latency_ms,
       ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY snap.latency_ms)::numeric, 2)::float AS p95_latency_ms,
       ROUND(AVG(snap.error_rate_percent)::numeric, 2)::float AS avg_error_rate_percent,
       ROUND(AVG(snap.requests_per_sec)::numeric, 2)::float AS avg_rps
FROM monitoring.metric_snapshots snap
JOIN monitoring.monitored_services ms ON ms.id = snap.service_id
WHERE snap.recorded_at >= NOW() - INTERVAL '24 hours'
GROUP BY ms.service_key
ORDER BY p95_latency_ms DESC;
"""


class AnalyticsRepository:
    def __init__(self, pool: asyncpg.Pool | None) -> None:
        self.pool = pool

    async def fetch_availability(self) -> list[dict[str, Any]]:
        if not self.pool:
            return []
        rows = await self.pool.fetch(AVAILABILITY_QUERY)
        return [dict(r) for r in rows]

    async def fetch_deployment_summary(self) -> dict[str, Any]:
        if not self.pool:
            return {
                "total_deployments": 0,
                "succeeded_count": 0,
                "failed_count": 0,
                "rolled_back_count": 0,
                "success_rate_percent": 100.0,
            }
        row = await self.pool.fetchrow(DEPLOYMENT_SUMMARY_QUERY)
        return dict(row) if row else {}

    async def fetch_incident_stats(self) -> dict[str, Any]:
        if not self.pool:
            return {
                "total_incidents": 0,
                "active_incidents": 0,
                "resolved_incidents": 0,
                "mttr_minutes": 0.0,
                "mtta_minutes": 0.0,
            }
        row = await self.pool.fetchrow(INCIDENT_STATS_QUERY)
        data = dict(row) if row else {}
        return {
            "total_incidents": data.get("total_incidents", 0),
            "active_incidents": data.get("active_incidents", 0),
            "resolved_incidents": data.get("resolved_incidents", 0),
            "mttr_minutes": round((data.get("avg_resolve_seconds", 0.0) or 0.0) / 60.0, 2),
            "mtta_minutes": round((data.get("avg_ack_seconds", 0.0) or 0.0) / 60.0, 2),
        }

    async def fetch_api_performance(self) -> list[dict[str, Any]]:
        if not self.pool:
            return []
        rows = await self.pool.fetch(API_PERF_QUERY)
        return [dict(r) for r in rows]

    async def list_reports(self) -> list[dict[str, Any]]:
        if not self.pool:
            return []
        rows = await self.pool.fetch(
            "SELECT id::text, report_name, report_type, generated_by, storage_location, s3_object_key, created_at "
            "FROM analytics.report_snapshots ORDER BY created_at DESC LIMIT 50"
        )
        return [dict(r) for r in rows]

    async def save_report(
        self,
        report_name: str,
        report_type: str,
        generated_by: str,
        storage_location: str,
        s3_object_key: str | None,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        if not self.pool:
            return {
                "id": "offline-report",
                "report_name": report_name,
                "report_type": report_type,
                "storage_location": storage_location,
                "s3_object_key": s3_object_key,
                "payload": payload,
            }
        row = await self.pool.fetchrow(
            """
            INSERT INTO analytics.report_snapshots
              (report_name, report_type, generated_by, storage_location, s3_object_key, payload)
            VALUES ($1, $2, $3, $4, $5, $6::jsonb)
            RETURNING id::text, report_name, report_type, generated_by, storage_location, s3_object_key, created_at
            """,
            report_name,
            report_type,
            generated_by,
            storage_location,
            s3_object_key,
            json.dumps(payload, default=str),
        )
        return dict(row)

    async def get_report(self, report_id: str) -> dict[str, Any] | None:
        if not self.pool:
            return None
        row = await self.pool.fetchrow(
            "SELECT id::text, report_name, report_type, generated_by, storage_location, s3_object_key, payload, created_at "
            "FROM analytics.report_snapshots WHERE id = $1::uuid",
            report_id,
        )
        return dict(row) if row else None
