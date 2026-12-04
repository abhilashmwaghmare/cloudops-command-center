# Service 7: Incident Management Service (`incident-service`)

- **Port**: `8006`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `incidents` (`incidents`, `incident_timeline`, `incident_notes`)
- **Responsibilities**:
  - Create, triage, prioritize (`P1`, `P2`, `P3`, `P4`), and assign incidents to engineers/teams
  - Manage incident status lifecycle (`OPEN`, `INVESTIGATING`, `MITIGATED`, `RESOLVED`, `POSTMORTEM`)
  - Maintain chronological incident timeline and resolution postmortem notes
  - Link triggering alerts and affected services for full root-cause traceability
- **Implementation Phase**: Phase 4
