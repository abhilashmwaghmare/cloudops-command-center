import { Router } from 'express';
import type { NotificationsController } from '../controllers/notifications.controller';

export function createDomainRouter(controller: NotificationsController): Router {
  const router = Router();
  router.get('/api/v1/notifications/status', controller.getStatus);
  router.get('/api/v1/notifications', controller.list);
  router.patch('/api/v1/notifications/:id/read', controller.markRead);
  router.post('/api/v1/notifications/read-all', controller.markAllRead);
  router.get('/api/v1/notifications/preferences', controller.getPreferences);
  router.patch('/api/v1/notifications/preferences', controller.updatePreferences);
  router.post('/api/v1/notifications/dispatch', controller.dispatch);
  return router;
}
