"""Typed runtime settings for Analytics & Reporting Service."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    service_name: str = os.getenv("SERVICE_NAME", "analytics-service")
    port: int = int(os.getenv("PORT", "8008"))
    app_mode: str = os.getenv("APP_MODE", "LOCAL_MODE")
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://cloudops_admin:cloudops_local_dev_pw@localhost:5432/cloudops",
    )
    aws_s3_reports_enabled: bool = os.getenv("AWS_S3_REPORTS_ENABLED", "false").lower() == "true"
    aws_s3_reports_bucket: str = os.getenv("AWS_S3_REPORTS_BUCKET", "")
    aws_region: str = os.getenv("AWS_REGION", "us-east-1")


settings = Settings()
