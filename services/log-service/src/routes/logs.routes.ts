import { Router } from 'express';
import { LogsController } from '../controllers/logs.controller';

export function createDomainRouter(controller: LogsController): Router {
  const router = Router();
  router.get('/api/v1/logs/status', controller.getStatus);
  return router;
}
