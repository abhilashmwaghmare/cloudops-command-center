import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, DualEventBus, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { DeploymentsController } from './controllers/deployments.controller';
import { DeploymentsRepository } from './repositories/deployments.repository';
import { createDomainRouter } from './routes/deployments.routes';
import { createHealthRouter } from './routes/health.routes';
import { DeploymentsService } from './services/deployments.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);
  const eventBus = new DualEventBus(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new DeploymentsRepository(db);
  const service = new DeploymentsService(repository, eventBus);
  const controller = new DeploymentsController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db, eventBus };
}
