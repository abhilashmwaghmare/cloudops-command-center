"""Pydantic DTOs for Analytics & Reporting API."""

from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel


class ServiceAvailabilityDTO(BaseModel):
    service_key: str
    display_name: str
    current_status: str
    data_source: str
    availability_percent: float
    avg_cpu_percent: float
    avg_memory_percent: float
    avg_latency_ms: float
    avg_error_rate_percent: float


class ReportRequestDTO(BaseModel):
    report_name: str
    report_type: str = "EXECUTIVE_SUMMARY"
    export_to_s3: bool = False


class ReportSummaryDTO(BaseModel):
    id: str
    report_name: str
    report_type: str
    storage_location: str
    created_at: datetime
