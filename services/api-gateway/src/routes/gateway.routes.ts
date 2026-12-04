import { Router } from 'express';
import type Redis from 'ioredis';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { env } from '../config/env';
import type { GatewayController } from '../controllers/gateway.controller';
import { createAuthMiddleware, requireRoles } from '../middleware/auth.middleware';

function buildProxy(target: string, mountPrefix: string, ws = false) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    ws,
    proxyTimeout: 15000,
    timeout: 15000,
    // Express strips the mount prefix from req.url; restore it so downstream routes match cleanly
    pathRewrite: (path) => (path.startsWith(mountPrefix) ? path : `${mountPrefix}${path === '/' ? '' : path}`),
  });
}

export function createDomainRouter(controller: GatewayController, redis?: Redis): Router {
  const router = Router();
  const authenticate = createAuthMiddleware(redis);

  router.get('/api/v1/status', controller.getStatus);
  router.get('/api/v1/gateway/health-summary', controller.getHealthSummary);

  // Public auth endpoints (register, login, refresh, status)
  router.use('/api/v1/auth', buildProxy(env.AUTH_SERVICE_URL, '/api/v1/auth'));

  // Protected domain microservices
  router.use('/api/v1/users', authenticate, buildProxy(env.USER_SERVICE_URL, '/api/v1/users'));
  router.use('/api/v1/teams', authenticate, buildProxy(env.USER_SERVICE_URL, '/api/v1/teams'));
  router.use('/api/v1/roles', authenticate, buildProxy(env.USER_SERVICE_URL, '/api/v1/roles'));

  router.use('/api/v1/monitoring', authenticate, buildProxy(env.MONITORING_SERVICE_URL, '/api/v1/monitoring'));
  router.use('/api/v1/services', authenticate, buildProxy(env.MONITORING_SERVICE_URL, '/api/v1/services'));
  router.use(
    '/api/v1/simulator',
    authenticate,
    requireRoles('ADMIN', 'INSTRUCTOR', 'SRE_LEAD'),
    buildProxy(env.MONITORING_SERVICE_URL, '/api/v1/simulator'),
  );

  router.use('/api/v1/alerts', authenticate, buildProxy(env.ALERT_SERVICE_URL, '/api/v1/alerts'));
  router.use('/api/v1/alert-rules', authenticate, buildProxy(env.ALERT_SERVICE_URL, '/api/v1/alert-rules'));
  router.use('/api/v1/deployments', authenticate, buildProxy(env.DEPLOYMENT_SERVICE_URL, '/api/v1/deployments'));
  router.use('/api/v1/incidents', authenticate, buildProxy(env.INCIDENT_SERVICE_URL, '/api/v1/incidents'));
  router.use('/api/v1/logs', authenticate, buildProxy(env.LOG_SERVICE_URL, '/api/v1/logs'));
  router.use('/api/v1/audit-logs', authenticate, buildProxy(env.LOG_SERVICE_URL, '/api/v1/audit-logs'));
  router.use('/api/v1/analytics', authenticate, buildProxy(env.ANALYTICS_SERVICE_URL, '/api/v1/analytics'));
  router.use('/api/v1/reports', authenticate, buildProxy(env.ANALYTICS_SERVICE_URL, '/api/v1/reports'));
  router.use('/api/v1/notifications', authenticate, buildProxy(env.NOTIFICATION_SERVICE_URL, '/api/v1/notifications'));

  // WebSocket Socket.IO proxy -> Notification Service
  router.use('/socket.io', buildProxy(env.NOTIFICATION_SERVICE_URL, '/socket.io', true));

  return router;
}
