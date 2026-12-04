import { Router } from 'express';
import type { Registry } from 'prom-client';
import { env } from '../config/env';

export function createHealthRouter(metricsRegistry: Registry): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: env.SERVICE_NAME,
      port: env.PORT,
      appMode: env.APP_MODE,
      schema: "notifications",
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/ready', (_req, res) => {
    res.status(200).json({
      status: 'ready',
      service: env.SERVICE_NAME,
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/metrics', async (_req, res) => {
    res.set('Content-Type', metricsRegistry.contentType);
    res.end(await metricsRegistry.metrics());
  });

  return router;
}
