"""Pure analytics calculations, CSV formatting, and opt-in S3 archival adapter."""

from __future__ import annotations

import csv
import io
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Iterable

from app.core.config import settings


@dataclass(frozen=True)
class DeploymentStats:
    total: int
    succeeded: int
    failed: int
    rolled_back: int
    success_rate_percent: float


def compute_deployment_stats(statuses: Iterable[str]) -> DeploymentStats:
    items = list(statuses)
    total = len(items)
    succeeded = sum(1 for s in items if s == "SUCCEEDED")
    failed = sum(1 for s in items if s == "FAILED")
    rolled_back = sum(1 for s in items if s == "ROLLED_BACK")
    rate = round((succeeded / total) * 100.0, 2) if total else 100.0
    return DeploymentStats(
        total=total,
        succeeded=succeeded,
        failed=failed,
        rolled_back=rolled_back,
        success_rate_percent=rate,
    )


def compute_mttr_minutes(resolution_durations_seconds: Iterable[float]) -> float:
    durations = [d for d in resolution_durations_seconds if d >= 0]
    if not durations:
        return 0.0
    return round((sum(durations) / len(durations)) / 60.0, 2)


def compute_availability_percent(healthy_samples: int, total_samples: int) -> float:
    if total_samples <= 0:
        return 100.0
    return round((healthy_samples / total_samples) * 100.0, 3)


def compute_percentile(values: Iterable[float], percentile: float) -> float:
    ordered = sorted(float(v) for v in values)
    if not ordered:
        return 0.0
    idx = (len(ordered) - 1) * (percentile / 100.0)
    lower = int(idx)
    upper = min(lower + 1, len(ordered) - 1)
    weight = idx - lower
    return round(ordered[lower] * (1 - weight) + ordered[upper] * weight, 2)


def serialize_report_csv(rows: list[dict[str, Any]]) -> str:
    if not rows:
        return "key,value\n"
    buf = io.StringIO()
    fieldnames = list(rows[0].keys())
    writer = csv.DictWriter(buf, fieldnames=fieldnames)
    writer.writeheader()
    for row in rows:
        writer.writerow(row)
    return buf.getvalue()


def maybe_archive_report_to_s3(report_id: str, payload: dict[str, Any]) -> tuple[str, str | None]:
    """Uploads report JSON to S3 ONLY when APP_MODE=AWS_MODE and AWS_S3_REPORTS_ENABLED=true."""
    if settings.app_mode != "AWS_MODE" or not settings.aws_s3_reports_enabled or not settings.aws_s3_reports_bucket:
        return "LOCAL_DB", None

    import boto3  # Imported lazily so LOCAL_MODE never requires AWS runtime auth

    key = f"reports/{datetime.now(timezone.utc).strftime('%Y/%m/%d')}/{report_id}.json"
    client = boto3.client("s3", region_name=settings.aws_region)
    client.put_object(
        Bucket=settings.aws_s3_reports_bucket,
        Key=key,
        Body=json.dumps(payload, default=str).encode("utf-8"),
        ContentType="application/json",
    )
    return "AWS_S3", key
