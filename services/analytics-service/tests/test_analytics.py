"""Unit tests for Analytics & Reporting Service calculation engine."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.services.analytics_engine import (
    compute_availability_percent,
    compute_deployment_stats,
    compute_mttr_minutes,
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


def test_compute_availability_percent() -> None:
    assert compute_availability_percent(999, 1000) == 99.9
    assert compute_availability_percent(0, 0) == 100.0


if __name__ == "__main__":
    test_compute_deployment_stats()
    test_compute_mttr_minutes()
    test_compute_availability_percent()
    print("[PASS] analytics-service unit tests passed.")
