import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, DualEventBus, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { AlertsController } from './controllers/alerts.controller';
import { AlertsRepository } from './repositories/alerts.repository';
import { createDomainRouter } from './routes/alerts.routes';
import { createHealthRouter } from './routes/health.routes';
import { AlertsService } from './services/alerts.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);
  const eventBus = new DualEventBus(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new AlertsRepository(db);
  const service = new AlertsService(repository, eventBus);
  const controller = new AlertsController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db, eventBus, service };
}
