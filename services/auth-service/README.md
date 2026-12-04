# Service 2: Authentication Service (`auth-service`)

- **Port**: `8001`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Owned PostgreSQL Schema**: `auth` (`credentials`, `refresh_tokens`, `auth_events`)
- **Responsibilities**:
  - User registration and login with bcrypt password hashing (cost 12)
  - JWT access token (15m) and rotating refresh token (7d) issuance
  - Logout with Redis token revocation blacklist
  - RBAC claim minting (`ADMIN`, `SRE_LEAD`, `DEVOPS_ENGINEER`, `INSTRUCTOR`, `VIEWER`)
  - Internal token verification endpoint and auth event logging
- **Implementation Phase**: Phase 2
