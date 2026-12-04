import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, DualEventBus, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { IncidentsController } from './controllers/incidents.controller';
import { IncidentsRepository } from './repositories/incidents.repository';
import { createHealthRouter } from './routes/health.routes';
import { createDomainRouter } from './routes/incidents.routes';
import { IncidentsService } from './services/incidents.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);
  const eventBus = new DualEventBus(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new IncidentsRepository(db);
  const service = new IncidentsService(repository, eventBus);
  const controller = new IncidentsController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db, eventBus };
}
