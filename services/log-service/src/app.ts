import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, DualEventBus, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { LogsController } from './controllers/logs.controller';
import { LogsRepository } from './repositories/logs.repository';
import { createHealthRouter } from './routes/health.routes';
import { createDomainRouter } from './routes/logs.routes';
import { LogsService } from './services/logs.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);
  const eventBus = new DualEventBus(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '2mb' }));
  app.use(metricsMiddleware);

  const repository = new LogsRepository(db);
  const service = new LogsService(repository, eventBus);
  const controller = new LogsController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db, eventBus, service };
}
