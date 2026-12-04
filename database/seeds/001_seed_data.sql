-- 001_seed_data.sql
-- Classroom & local demo seed data (idempotent).
-- Sample local-dev password for all seeded users: CloudOps@2026! (bcrypt hash below)

INSERT INTO users.roles (code, name, description) VALUES
    ('ADMIN', 'Platform Administrator', 'Full administrative control over all CloudOps services and RBAC'),
    ('SRE_LEAD', 'SRE Lead', 'Manage incidents, alert rules, rollbacks, and production deployments'),
    ('DEVOPS_ENGINEER', 'DevOps Engineer', 'Operate deployments, acknowledge alerts, investigate logs and incidents'),
    ('INSTRUCTOR', 'Classroom Instructor', 'Full demo control panel privileges to inject failure & recovery scenarios'),
    ('VIEWER', 'Read-Only Observer', 'View dashboards, logs, analytics, and incident timelines')
ON CONFLICT (code) DO NOTHING;

INSERT INTO users.permissions (code, resource, action, description) VALUES
    ('services:read', 'services', 'read', 'View monitored services and health'),
    ('simulator:control', 'simulator', 'control', 'Trigger failure and recovery demo scenarios'),
    ('alerts:manage', 'alerts', 'manage', 'Create rules, acknowledge and resolve alerts'),
    ('deployments:approve', 'deployments', 'approve', 'Approve or roll back releases'),
    ('incidents:manage', 'incidents', 'manage', 'Create, assign, update and resolve incidents'),
    ('users:admin', 'users', 'admin', 'Manage users, roles, and teams')
ON CONFLICT (code) DO NOTHING;

INSERT INTO users.teams (name, slug, description, oncall_channel) VALUES
    ('Platform SRE', 'platform-sre', 'Core reliability, observability, and incident response team', '#sre-oncall'),
    ('Core Payments', 'core-payments', 'Owns high-availability payment and billing workloads', '#payments-ops'),
    ('Cloud Infrastructure', 'cloud-infra', 'Owns AWS Terraform, Kubernetes, and CI/CD pipelines', '#cloud-platform')
ON CONFLICT (slug) DO NOTHING;

-- Seed 10 monitored services (includes payment-service for live classroom failure walkthrough)
INSERT INTO monitoring.monitored_services (service_key, display_name, runtime, environment, version, owner_team, status, data_source) VALUES
    ('api-gateway', 'API Gateway', 'Node.js 20 / Express', 'production', '1.4.2', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('auth-service', 'Authentication Service', 'Node.js 20 / Express', 'production', '1.3.0', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('user-service', 'User Management Service', 'Node.js 20 / Express', 'production', '1.2.1', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('payment-service', 'Payment Processing Service', 'Node.js 20 / Express', 'production', '2.8.4', 'Core Payments', 'HEALTHY', 'SIMULATED'),
    ('monitoring-service', 'Infrastructure Monitoring', 'Node.js 20 / Express', 'production', '1.5.0', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('alert-service', 'Alert Management Engine', 'Node.js 20 / Express', 'production', '1.2.0', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('deployment-service', 'Deployment Orchestrator', 'Node.js 20 / Express', 'production', '1.1.4', 'Cloud Infrastructure', 'HEALTHY', 'SIMULATED'),
    ('incident-service', 'Incident Command Service', 'Node.js 20 / Express', 'production', '1.2.3', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('log-service', 'Centralized Log Ingestion', 'Node.js 20 / Express', 'production', '1.3.1', 'Platform SRE', 'HEALTHY', 'SIMULATED'),
    ('analytics-service', 'Analytics & Reporting API', 'Python 3.12 / FastAPI', 'production', '1.4.0', 'Cloud Infrastructure', 'HEALTHY', 'SIMULATED')
ON CONFLICT (service_key) DO NOTHING;

INSERT INTO monitoring.simulator_state (id, active_scenario, target_service_key, triggered_by)
VALUES (1, 'NORMAL', 'payment-service', 'system')
ON CONFLICT (id) DO NOTHING;

-- Seed default alert rules
INSERT INTO alerts.alert_rules (name, service_key, metric_name, operator, threshold_value, severity, is_enabled) VALUES
    ('Critical High CPU (> 85%)', NULL, 'cpu_percent', 'GT', 85.00, 'CRITICAL', TRUE),
    ('Warning Elevated CPU (> 70%)', NULL, 'cpu_percent', 'GT', 70.00, 'WARNING', TRUE),
    ('Critical High Memory (> 85%)', NULL, 'memory_percent', 'GT', 85.00, 'CRITICAL', TRUE),
    ('Critical API Latency (> 500ms)', NULL, 'latency_ms', 'GT', 500.00, 'CRITICAL', TRUE),
    ('Critical Error Rate Spike (> 5%)', NULL, 'error_rate_percent', 'GT', 5.00, 'CRITICAL', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Seed SLO targets
INSERT INTO analytics.slo_targets (service_key, availability_target, p95_latency_ms, max_error_rate)
SELECT service_key, 99.900, 250.00, 1.00
FROM monitoring.monitored_services
ON CONFLICT (service_key) DO NOTHING;

-- Seed baseline deployment records
INSERT INTO deployments.deployments (service_key, version, git_commit_sha, environment, status, initiated_by_email, release_notes, started_at, completed_at) VALUES
    ('api-gateway', '1.4.2', 'a8f31c90', 'production', 'SUCCEEDED', 'sre@cloudops.local', 'Enabled Redis sliding-window rate limiter', NOW() - INTERVAL '18 hours', NOW() - INTERVAL '17 hours 55 minutes'),
    ('payment-service', '2.8.4', 'c41d09be', 'production', 'SUCCEEDED', 'devops@cloudops.local', 'Updated Stripe retry backoff & circuit breaker', NOW() - INTERVAL '10 hours', NOW() - INTERVAL '9 hours 52 minutes'),
    ('analytics-service', '1.4.0', 'e90b44aa', 'staging', 'PENDING_APPROVAL', 'devops@cloudops.local', 'Added MTTR percentile export endpoint', NULL, NULL)
ON CONFLICT (service_key, version, git_commit_sha, environment) DO NOTHING;

-- Seed initial historical resolved incident
INSERT INTO incidents.incidents (incident_code, title, description, service_key, priority, status, assignee_email, reporter_email, resolution_notes, resolved_at) VALUES
    ('INC-1001', 'Elevated p95 latency on payment-service checkout API', 'Upstream connection pool saturated during flash traffic spike.', 'payment-service', 'P2', 'RESOLVED', 'sre@cloudops.local', 'alert-service@cloudops.local', 'Increased PostgreSQL pool size and verified p95 dropped below 120ms.', NOW() - INTERVAL '6 hours')
ON CONFLICT (incident_code) DO NOTHING;
