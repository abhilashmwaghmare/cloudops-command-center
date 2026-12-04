import { Router } from 'express';
import { DeploymentsController } from '../controllers/deployments.controller';

export function createDomainRouter(controller: DeploymentsController): Router {
  const router = Router();
  router.get('/api/v1/deployments/status', controller.getStatus);
  return router;
}
