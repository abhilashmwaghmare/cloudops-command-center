import { Router } from 'express';
import type { DeploymentsController } from '../controllers/deployments.controller';

export function createDomainRouter(controller: DeploymentsController): Router {
  const router = Router();
  router.get('/api/v1/deployments/status', controller.getStatus);
  router.get('/api/v1/deployments', controller.list);
  router.post('/api/v1/deployments', controller.create);
  router.get('/api/v1/deployments/:id', controller.getById);
  router.post('/api/v1/deployments/:id/approve', controller.approve);
  router.post('/api/v1/deployments/:id/reject', controller.reject);
  router.post('/api/v1/deployments/:id/rollback', controller.rollback);
  return router;
}
