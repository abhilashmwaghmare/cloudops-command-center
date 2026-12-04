import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createDbPool, createMetricsRegistry, createRedisClient, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { AuthController } from './controllers/auth.controller';
import { AuthRepository } from './repositories/auth.repository';
import { createDomainRouter } from './routes/auth.routes';
import { createHealthRouter } from './routes/health.routes';
import { AuthService } from './services/auth.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const db = createDbPool(env.DATABASE_URL);
  const redis = createRedisClient(env.REDIS_URL);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',') }));
  app.use(express.json({ limit: '1mb' }));
  app.use(metricsMiddleware);

  const repository = new AuthRepository(db);
  const service = new AuthService(repository, redis);
  const controller = new AuthController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller));
  app.use(errorHandler);

  return { app, db, redis, service };
}
