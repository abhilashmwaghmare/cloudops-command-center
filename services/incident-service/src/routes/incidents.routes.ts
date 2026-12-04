import { Router } from 'express';
import { IncidentsController } from '../controllers/incidents.controller';

export function createDomainRouter(controller: IncidentsController): Router {
  const router = Router();
  router.get('/api/v1/incidents/status', controller.getStatus);
  return router;
}
