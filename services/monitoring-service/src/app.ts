import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, DualEventBus, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { MonitoringController } from './controllers/monitoring.controller';
import { MonitoringRepository } from './repositories/monitoring.repository';
import { createHealthRouter } from './routes/health.routes';
import { createDomainRouter } from './routes/monitoring.routes';
import { MonitoringService } from './services/monitoring.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);
  const eventBus = new DualEventBus(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new MonitoringRepository(db);
  const service = new MonitoringService(repository, eventBus);
  const controller = new MonitoringController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db, eventBus, service };
}
