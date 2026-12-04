import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { UsersController } from './controllers/users.controller';
import { UsersRepository } from './repositories/users.repository';
import { createHealthRouter } from './routes/health.routes';
import { createDomainRouter } from './routes/users.routes';
import { UsersService } from './services/users.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new UsersRepository(db);
  const service = new UsersService(repository);
  const controller = new UsersController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db };
}
