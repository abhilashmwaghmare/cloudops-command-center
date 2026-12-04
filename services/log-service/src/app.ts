import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createMetricsRegistry, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { LogsController } from './controllers/logs.controller';
import { LogsRepository } from './repositories/logs.repository';
import { createDomainRouter } from './routes/logs.routes';
import { createHealthRouter } from './routes/health.routes';
import { LogsService } from './services/logs.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new LogsRepository();
  const service = new LogsService(repository);
  const controller = new LogsController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return app;
}
