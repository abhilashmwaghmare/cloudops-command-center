import { Router } from 'express';
import type { AlertsController } from '../controllers/alerts.controller';

export function createDomainRouter(controller: AlertsController): Router {
  const router = Router();
  router.get('/api/v1/alerts/status', controller.getStatus);
  router.get('/api/v1/alerts', controller.listAlerts);
  router.get('/api/v1/alerts/:id', controller.getAlert);
  router.post('/api/v1/alerts/:id/acknowledge', controller.acknowledgeAlert);
  router.post('/api/v1/alerts/:id/resolve', controller.resolveAlert);
  router.post('/api/v1/alerts/webhook', controller.alertmanagerWebhook);

  router.get('/api/v1/alert-rules', controller.listRules);
  router.post('/api/v1/alert-rules', controller.createRule);
  router.patch('/api/v1/alert-rules/:id', controller.updateRule);
  router.delete('/api/v1/alert-rules/:id', controller.deleteRule);
  return router;
}
