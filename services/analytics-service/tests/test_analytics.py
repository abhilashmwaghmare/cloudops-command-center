"""Unit tests for Analytics & Reporting Service calculation engine, CSV export & S3 guard."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.services.analytics_engine import (
    compute_availability_percent,
    compute_deployment_stats,
    compute_mttr_minutes,
    compute_percentile,
    maybe_archive_report_to_s3,
    serialize_report_csv,
)


def test_compute_deployment_stats() -> None:
    stats = compute_deployment_stats(["SUCCEEDED", "SUCCEEDED", "FAILED", "ROLLED_BACK"])
    assert stats.total == 4
    assert stats.succeeded == 2
    assert stats.failed == 1
    assert stats.rolled_back == 1
    assert stats.success_rate_percent == 50.0


def test_compute_mttr_minutes() -> None:
    assert compute_mttr_minutes([300, 900]) == 10.0
    assert compute_mttr_minutes([]) == 0.0


def test_compute_availability_and_percentile() -> None:
    assert compute_availability_percent(999, 1000) == 99.9
    assert compute_availability_percent(0, 0) == 100.0
    assert compute_percentile([10, 20, 30, 40, 100], 95) == 88.0


def test_csv_serialization_and_local_mode_s3_guard() -> None:
    csv_out = serialize_report_csv([{"service_key": "payment-service", "availability_percent": 99.95}])
    assert "service_key,availability_percent" in csv_out
    assert "payment-service,99.95" in csv_out

    storage, key = maybe_archive_report_to_s3("rep-1", {"ok": True})
    assert storage == "LOCAL_DB"
    assert key is None


if __name__ == "__main__":
    test_compute_deployment_stats()
    test_compute_mttr_minutes()
    test_compute_availability_and_percentile()
    test_csv_serialization_and_local_mode_s3_guard()
    print("[PASS] analytics-service unit tests passed.")
