"""Read-only SQL repository for cross-domain analytics views."""

from __future__ import annotations

AVAILABILITY_QUERY = """
SELECT service_key, display_name, current_status, data_source,
       COALESCE(availability_percent, 100.0) AS availability_percent,
       COALESCE(avg_cpu_percent, 0.0) AS avg_cpu_percent,
       COALESCE(avg_memory_percent, 0.0) AS avg_memory_percent,
       COALESCE(avg_latency_ms, 0.0) AS avg_latency_ms,
       COALESCE(avg_error_rate_percent, 0.0) AS avg_error_rate_percent
FROM analytics.v_service_availability
ORDER BY service_key ASC;
"""

DEPLOYMENT_SUMMARY_QUERY = """
SELECT total_deployments, succeeded_count, failed_count,
       rolled_back_count, COALESCE(success_rate_percent, 100.0) AS success_rate_percent
FROM analytics.v_deployment_summary;
"""
