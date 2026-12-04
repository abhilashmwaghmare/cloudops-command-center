# Service 6: Deployment Management Service (`deployment-service`)

- **Port**: `8005`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `deployments` (`deployments`, `deployment_approvals`, `deployment_events`)
- **Responsibilities**:
  - Track application deployment records, semantic versions, git commit SHAs, and target environments
  - Release approval workflow (`PENDING_APPROVAL` -> `APPROVED` -> `DEPLOYING` -> `SUCCEEDED` / `FAILED`)
  - Rollback creation linked to prior healthy release with full event timeline
  - Emit `deployments.updated` events for live UI and notification fan-out
- **Implementation Phase**: Phase 4
