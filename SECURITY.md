# Security Policy — CloudOps Command Center

## Secret Hygiene
- **NEVER** commit `.env`, `terraform.tfvars`, `*.pem`, `*.key`, JWT signing secrets, database passwords, or AWS IAM access keys.
- In `AWS_MODE`, always rely on EC2 **IAM Instance Profiles** and **GitHub OIDC Roles** with least-privilege policies.

## Application Security Controls
1. **Authentication**: bcrypt password hashing (cost 12), short-lived JWT access tokens (`15m`), rotating refresh tokens (`7d`), and Redis-backed logout revocation.
2. **Authorization**: Role-Based Access Control (`ADMIN`, `SRE_LEAD`, `DEVOPS_ENGINEER`, `INSTRUCTOR`, `VIEWER`) enforced at API Gateway and domain services.
3. **API Protection**: Sliding-window rate limiting, Helmet HTTP security headers, strict CORS allowlists, and Zod/Pydantic schema validation.
4. **Container Hardening**: Multi-stage Dockerfiles, pinned Alpine/Slim base images, dedicated non-root runtime user (`appuser`), and automated Trivy vulnerability scanning in CI.

## Reporting a Vulnerability
Report security issues privately to `security@cloudops.local` rather than opening a public GitHub issue.
