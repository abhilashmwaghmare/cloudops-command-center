import { Router } from 'express';
import type { MonitoringController } from '../controllers/monitoring.controller';

export function createDomainRouter(controller: MonitoringController): Router {
  const router = Router();
  router.get('/api/v1/monitoring/status', controller.getStatus);
  router.get('/api/v1/monitoring/overview', controller.getOverview);
  router.get('/api/v1/monitoring/metrics', controller.getMetrics);
  router.get('/api/v1/monitoring/aws-cloudwatch', controller.getAwsCloudWatch);

  router.get('/api/v1/services', controller.listServices);
  router.get('/api/v1/services/:serviceKey', controller.getService);

  router.get('/api/v1/simulator/status', controller.getSimulatorStatus);
  router.post('/api/v1/simulator/scenario', controller.triggerScenario);
  router.post('/api/v1/simulator/reset', controller.resetSimulator);
  return router;
}
