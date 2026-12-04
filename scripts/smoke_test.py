"""Automated 10-Microservice Health & Smoke Test Runner for CloudOps Command Center."""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "shared/service-catalog.json").read_text(encoding="utf-8"))


def check_endpoint(url: str, timeout: float = 5.0) -> tuple[bool, str]:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            if 200 <= resp.status < 300:
                return True, f"HTTP {resp.status}"
            return False, f"HTTP {resp.status}"
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        return False, str(exc)


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify health of all 10 CloudOps microservices.")
    parser.add_argument("--host", default="127.0.0.1", help="Target host for direct port checks")
    parser.add_argument("--base-url", default="", help="Optional API Gateway base URL check")
    args = parser.parse_args()

    failures = 0
    if args.base_url:
        ok, detail = check_endpoint(f"{args.base_url.rstrip('/')}/health")
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] gateway -> {args.base_url.rstrip('/')}/health ({detail})")
        if not ok:
            failures += 1
        return 1 if failures else 0

    for svc in CATALOG["services"]:
        url = f"http://{args.host}:{svc['port']}{svc['healthPath']}"
        ok, detail = check_endpoint(url)
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {svc['id']:22s} -> {url} ({detail})")
        if not ok:
            failures += 1

    print(f"\nSmoke test finished with {failures} failure(s) out of {len(CATALOG['services'])} services.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
