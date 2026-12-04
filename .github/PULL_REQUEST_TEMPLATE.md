## Summary
<!-- Describe what changed and why -->

## Affected Services / Modules
- [ ] `frontend`
- [ ] `api-gateway` / `auth-service` / `user-service`
- [ ] `monitoring-service` / `alert-service` / `incident-service` / `log-service`
- [ ] `deployment-service` / `analytics-service` / `notification-service`
- [ ] `database` migrations
- [ ] `infrastructure` (Docker / Kubernetes / Helm / Terraform)
- [ ] `monitoring` / `docs`

## Verification Checklist
- [ ] Unit and integration tests pass locally
- [ ] Zero secrets, `.env`, `.tfvars`, or AWS keys committed
- [ ] Health (`/health`, `/ready`) and Prometheus (`/metrics`) endpoints remain intact
- [ ] Simulated metrics remain explicitly labeled `data_source: "SIMULATED"`
- [ ] Documentation / runbooks updated if operational behavior changed
