# Changelog

All notable changes to **CloudOps Command Center** are documented following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]
### Added
- Enterprise monorepo governance (`CODEOWNERS`, `Makefile`, `SECURITY.md`, `CONTRIBUTING.md`, ADRs, SRE Runbooks, `Jenkinsfile`).
- Complete database schema migrations (`001`–`010`) and seed data across 9 isolated PostgreSQL schemas.
- Shared TypeScript platform package (`shared/node`) and enterprise layered structures for all 10 microservices and feature-sliced React frontend.
- Multi-stage Dockerfiles, Docker Compose (with `kafka` & `observability` profiles), Kubernetes manifests, Helm chart, modular Terraform, Prometheus/Grafana/Loki/Alertmanager configs, and GitHub Actions CI/CD workflows.

## [1.0.0-phase1] - 2026-12-04
### Added
- System architecture specification, 10-service boundary definitions, shared JSON service/event contracts, environment templates (`LOCAL_MODE` / `AWS_MODE`), and 8 dedicated multi-platform deployment guides.
