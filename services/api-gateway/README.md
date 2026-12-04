# Service 1: API Gateway (`api-gateway`)

- **Port**: `8000`
- **Runtime**: Node.js 20 + Express 4 + TypeScript
- **Data Ownership**: Stateless (Redis used for sliding-window rate limiting and revoked JWT checks)
- **Responsibilities**:
  - Central HTTP & WebSocket entry point for all clients (`/api/v1/*`, `/socket.io/*`)
  - JWT access token verification and RBAC header propagation (`x-user-id`, `x-user-role`, `x-user-email`)
  - Correlation ID (`x-request-id`) generation and distributed trace forwarding
  - Rate limiting, Helmet security headers, strict CORS, request payload validation
  - Standardized JSON error handling and `/health`, `/ready`, `/metrics` endpoints
- **Implementation Phase**: Phase 2 (core) & Phase 5 (full 10-service routing)
