# Frontend — CloudOps Command Center UI

- **Stack**: React 18.3, TypeScript 5.6, Vite 5.4, Tailwind CSS 3.4, shadcn/ui primitives, Recharts 2.13, Socket.IO Client 4.8
- **Design**: Premium dark-first enterprise SaaS UI (inspired by Datadog, Grafana, Linear, AWS Console) with optional light theme toggle
- **Pages (13)**:
  1. Login (`/login`)
  2. Registration (`/register`)
  3. Executive Overview (`/`)
  4. Infrastructure Monitoring (`/infrastructure`)
  5. Microservices Health (`/services`)
  6. Deployment Management (`/deployments`)
  7. Incident Management (`/incidents`)
  8. Alert Centre (`/alerts`)
  9. Application Logs (`/logs`)
  10. Analytics and Reports (`/analytics`)
  11. Team Management (`/teams`)
  12. Settings (`/settings`)
  13. Instructor Demo Control Panel (`/demo-control`)
- **Metric Provenance**: Every chart and metric card displays an explicit `SIMULATED` or `AWS LIVE` badge driven directly by the backend `data_source` field.
- **Implementation Phase**: Phase 6 & Phase 7
