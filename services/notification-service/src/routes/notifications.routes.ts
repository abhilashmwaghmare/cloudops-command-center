import { Router } from 'express';
import { NotificationsController } from '../controllers/notifications.controller';

export function createDomainRouter(controller: NotificationsController): Router {
  const router = Router();
  router.get('/api/v1/notifications/status', controller.getStatus);
  return router;
}
