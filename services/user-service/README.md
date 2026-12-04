# Service 3: User Management Service (`user-service`)

- **Port**: `8002`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `users` (`profiles`, `roles`, `permissions`, `role_permissions`, `teams`, `team_members`, `activity_history`)
- **Responsibilities**:
  - User profile lifecycle and directory search
  - Team creation, membership assignment, and on-call group metadata
  - Role and granular permission management (RBAC administration)
  - Per-user operational activity history tracking
- **Implementation Phase**: Phase 3
