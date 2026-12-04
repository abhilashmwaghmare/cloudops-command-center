"""Phase 1 Verification Suite for CloudOps Command Center.

Validates repository layout, service catalog integrity, event contracts,
environment templates, and ensures zero empty placeholder files exist.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_DIRS = [
    "frontend",
    "services/api-gateway",
    "services/auth-service",
    "services/user-service",
    "services/monitoring-service",
    "services/alert-service",
    "services/deployment-service",
    "services/incident-service",
    "services/log-service",
    "services/analytics-service",
    "services/notification-service",
    "shared",
    "database",
    "infrastructure/docker",
    "infrastructure/kubernetes",
    "infrastructure/helm",
    "infrastructure/terraform",
    "monitoring/prometheus",
    "monitoring/grafana",
    "monitoring/loki",
    "monitoring/alertmanager",
    "scripts",
    "tests",
    "docs/architecture",
    "docs/api",
    "docs/deployment",
    "docs/training",
    ".github/workflows",
]

REQUIRED_FILES = [
    "README.md",
    ".gitignore",
    ".env.example",
    ".env.local.example",
    ".env.aws.example",
    "shared/service-catalog.json",
    "shared/events-contract.json",
    "docs/architecture/ARCHITECTURE.md",
    "docs/architecture/SERVICE_BOUNDARIES.md",
    "docs/architecture/DATABASE_DESIGN.md",
    "docs/architecture/ROADMAP.md",
]


def assert_directories_exist() -> None:
    missing = [d for d in REQUIRED_DIRS if not (ROOT / d).is_dir()]
    assert not missing, f"Missing required directories: {missing}"


def assert_files_exist_and_non_empty() -> None:
    missing = [f for f in REQUIRED_FILES if not (ROOT / f).is_file()]
    assert not missing, f"Missing required files: {missing}"

    empty_files = []
    for path in ROOT.rglob("*"):
        if ".git" in path.parts:
            continue
        if path.is_file() and path.stat().st_size == 0:
            empty_files.append(str(path.relative_to(ROOT)))
    assert not empty_files, f"Found empty placeholder files: {empty_files}"


def assert_service_catalog() -> set[str]:
    catalog = json.loads((ROOT / "shared/service-catalog.json").read_text(encoding="utf-8"))
    services = catalog["services"]
    assert len(services) == 10, f"Expected 10 microservices, found {len(services)}"

    ids = [s["id"] for s in services]
    ports = [s["port"] for s in services]
    schemas = [s["dbSchema"] for s in services if s["dbSchema"] is not None]

    assert len(set(ids)) == 10, f"Duplicate service IDs: {ids}"
    assert len(set(ports)) == 10, f"Duplicate service ports: {ports}"
    assert len(set(schemas)) == len(schemas) == 9, f"Expected 9 unique stateful schemas, got {schemas}"

    for svc in services:
        svc_dir = ROOT / svc["path"]
        assert svc_dir.is_dir(), f"Service directory missing: {svc['path']}"
        assert (svc_dir / "README.md").is_file(), f"Service README missing: {svc['path']}/README.md"

    return set(ids)


def assert_events_contract(valid_services: set[str]) -> None:
    contract = json.loads((ROOT / "shared/events-contract.json").read_text(encoding="utf-8"))
    events = contract["events"]
    assert len(events) >= 6, "Expected at least 6 domain event types"

    for evt in events:
        for producer in evt["producers"]:
            assert producer in valid_services, f"Unknown producer '{producer}' in {evt['eventType']}"
        for consumer in evt["consumers"]:
            assert consumer in valid_services, f"Unknown consumer '{consumer}' in {evt['eventType']}"


def assert_env_templates() -> None:
    for env_file in (".env.example", ".env.local.example", ".env.aws.example"):
        content = (ROOT / env_file).read_text(encoding="utf-8")
        assert "APP_MODE=" in content, f"{env_file} missing APP_MODE"
        assert "AWS_CLOUDWATCH_ENABLED=false" in content, f"{env_file} must default AWS_CLOUDWATCH_ENABLED=false"
        assert "AWS_S3_REPORTS_ENABLED=false" in content, f"{env_file} must default AWS_S3_REPORTS_ENABLED=false"
        assert not re.search(r"AKIA[0-9A-Z]{16}", content), f"{env_file} contains AWS key pattern"
        assert "AWS_SECRET_ACCESS_KEY=" not in content, f"{env_file} must not define static AWS_SECRET_ACCESS_KEY"


def main() -> int:
    checks = [
        ("Required directory structure", assert_directories_exist),
        ("Required files & zero empty files", assert_files_exist_and_non_empty),
    ]
    for label, fn in checks:
        fn()
        print(f"[PASS] {label}")

    service_ids = assert_service_catalog()
    print(f"[PASS] Service catalog validated ({len(service_ids)} independent microservices)")

    assert_events_contract(service_ids)
    print("[PASS] Event bus contract validated against service catalog")

    assert_env_templates()
    print("[PASS] Environment templates validated (LOCAL_MODE & AWS_MODE security checks)")

    print("\nALL PHASE 1 CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
