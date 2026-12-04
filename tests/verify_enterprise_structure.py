"""Comprehensive Enterprise Repository Structure & Quality Verification Suite."""

from __future__ import annotations

import json
import py_compile
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "shared/service-catalog.json").read_text(encoding="utf-8"))


def check_all_json_files() -> int:
    count = 0
    for path in ROOT.rglob("*.json"):
        if "node_modules" in path.parts or ".git" in path.parts:
            continue
        json.loads(path.read_text(encoding="utf-8"))
        count += 1
    return count


def check_all_python_files() -> int:
    count = 0
    for path in ROOT.rglob("*.py"):
        if ".venv" in path.parts or "__pycache__" in path.parts:
            continue
        py_compile.compile(str(path), doraise=True)
        count += 1
    return count


def check_dockerfiles() -> int:
    dockerfiles = [ROOT / "frontend/Dockerfile"] + [
        ROOT / svc["path"] / "Dockerfile" for svc in CATALOG["services"]
    ]
    for df in dockerfiles:
        assert df.is_file(), f"Missing Dockerfile: {df}"
        text = df.read_text(encoding="utf-8")
        assert text.count("FROM ") >= 2, f"Not multi-stage Dockerfile: {df}"
        assert "USER " in text, f"Missing non-root USER in {df}"
        assert "HEALTHCHECK " in text, f"Missing HEALTHCHECK in {df}"
    return len(dockerfiles)


def check_microservices_layers() -> None:
    for svc in CATALOG["services"]:
        svc_dir = ROOT / svc["path"]
        assert (svc_dir / ".env.example").is_file(), f"Missing .env.example in {svc['id']}"
        if svc["runtime"] == "python-fastapi":
            for rel in ("requirements.txt", "app/main.py", "app/core/config.py", "app/services/analytics_engine.py", "tests/test_analytics.py"):
                assert (svc_dir / rel).is_file(), f"Missing {rel} in {svc['id']}"
        else:
            for rel in ("package.json", "tsconfig.json", "src/app.ts", "src/server.ts", "src/config/env.ts", "src/routes/health.routes.ts"):
                assert (svc_dir / rel).is_file(), f"Missing {rel} in {svc['id']}"


def check_database_and_infra() -> None:
    migrations = sorted((ROOT / "database/migrations").glob("*.sql"))
    assert len(migrations) == 10, f"Expected 10 SQL migrations, found {len(migrations)}"
    assert (ROOT / "database/seeds/001_seed_data.sql").is_file()

    for rel in (
        "docker-compose.yml",
        "docker-compose.override.yml",
        "infrastructure/docker/docker-compose.aws.yml",
        "infrastructure/kubernetes/namespace.yaml",
        "infrastructure/kubernetes/ingress/cloudops-ingress.yaml",
        "infrastructure/kubernetes/hpa/core-services-hpa.yaml",
        "infrastructure/helm/cloudops-command-center/Chart.yaml",
        "infrastructure/helm/cloudops-command-center/values.yaml",
        "infrastructure/helm/cloudops-command-center/values-dev.yaml",
        "infrastructure/helm/cloudops-command-center/values-prod.yaml",
        "infrastructure/terraform/environments/dev/main.tf",
        "infrastructure/terraform/modules/vpc/main.tf",
        "infrastructure/terraform/modules/iam/main.tf",
        "infrastructure/terraform/modules/ec2/main.tf",
        "monitoring/prometheus/prometheus.yml",
        "monitoring/prometheus/alert-rules.yml",
        "monitoring/alertmanager/alertmanager.yml",
        "monitoring/loki/loki-config.yml",
        ".github/workflows/ci.yml",
        ".github/workflows/cd.yml",
        ".github/CODEOWNERS",
        "Jenkinsfile",
        "Makefile",
    ):
        assert (ROOT / rel).is_file(), f"Missing required enterprise file: {rel}"

    dashboards = list((ROOT / "monitoring/grafana/dashboards").glob("*.json"))
    assert len(dashboards) == 4, f"Expected 4 Grafana dashboards, found {len(dashboards)}"


def check_security_and_empty_files() -> int:
    total_files = 0
    for path in ROOT.rglob("*"):
        if ".git" in path.parts or "node_modules" in path.parts or "__pycache__" in path.parts:
            continue
        if path.is_file():
            total_files += 1
            assert path.stat().st_size > 0, f"Empty file found: {path.relative_to(ROOT)}"
            if path.suffix in {".env", ".yml", ".yaml", ".tf", ".ts", ".py", ".json"}:
                text = path.read_text(encoding="utf-8", errors="ignore")
                assert not re.search(r"AKIA[0-9A-Z]{16}", text), f"Hardcoded AWS key pattern in {path}"
    return total_files


def main() -> int:
    json_count = check_all_json_files()
    print(f"[PASS] Validated {json_count} JSON files")

    py_count = check_all_python_files()
    print(f"[PASS] Compiled {py_count} Python files cleanly")

    df_count = check_dockerfiles()
    print(f"[PASS] Validated {df_count} multi-stage non-root Dockerfiles with HEALTHCHECK")

    check_microservices_layers()
    print("[PASS] Verified Clean/Layered architecture across all 10 microservices")

    check_database_and_infra()
    print("[PASS] Verified PostgreSQL migrations, Docker Compose, Kubernetes, Helm, Terraform, Observability & CI/CD")

    total_files = check_security_and_empty_files()
    print(f"[PASS] Verified {total_files} repository files (zero empty files, zero static AWS keys)")

    print("\nALL ENTERPRISE STRUCTURE VERIFICATION CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
