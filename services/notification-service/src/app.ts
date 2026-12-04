import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createMetricsRegistry, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { NotificationsController } from './controllers/notifications.controller';
import { NotificationsRepository } from './repositories/notifications.repository';
import { createDomainRouter } from './routes/notifications.routes';
import { createHealthRouter } from './routes/health.routes';
import { NotificationsService } from './services/notifications.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new NotificationsRepository();
  const service = new NotificationsService(repository);
  const controller = new NotificationsController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return app;
}
