import { Router } from 'express';
import type { LogsController } from '../controllers/logs.controller';

export function createDomainRouter(controller: LogsController): Router {
  const router = Router();
  router.get('/api/v1/logs/status', controller.getStatus);
  router.get('/api/v1/logs', controller.listLogs);
  router.post('/api/v1/logs', controller.ingestLog);
  router.get('/api/v1/logs/stats', controller.getStats);
  router.get('/api/v1/audit-logs', controller.listAuditLogs);
  router.post('/api/v1/audit-logs', controller.createAuditLog);
  return router;
}
