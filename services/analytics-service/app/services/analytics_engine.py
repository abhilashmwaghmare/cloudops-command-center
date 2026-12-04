"""Pure analytics calculation engine (SLO availability, MTTR, deployment rates)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable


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
