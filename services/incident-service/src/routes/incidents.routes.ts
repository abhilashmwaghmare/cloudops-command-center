import { Router } from 'express';
import type { IncidentsController } from '../controllers/incidents.controller';

export function createDomainRouter(controller: IncidentsController): Router {
  const router = Router();
  router.get('/api/v1/incidents/status', controller.getStatus);
  router.get('/api/v1/incidents', controller.list);
  router.post('/api/v1/incidents', controller.create);
  router.get('/api/v1/incidents/:id', controller.getById);
  router.patch('/api/v1/incidents/:id', controller.update);
  router.post('/api/v1/incidents/:id/assign', controller.assign);
  router.post('/api/v1/incidents/:id/status', controller.updateStatus);
  router.post('/api/v1/incidents/:id/timeline', controller.addTimeline);
  router.post('/api/v1/incidents/:id/resolve', controller.resolve);
  return router;
}
