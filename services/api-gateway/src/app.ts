import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { createMetricsRegistry, createRedisClient, errorHandler } from '@cloudops/shared';
import { env } from './config/env';
import { GatewayController } from './controllers/gateway.controller';
import { correlationMiddleware } from './middleware/correlation.middleware';
import { GatewayRepository } from './repositories/gateway.repository';
import { createDomainRouter } from './routes/gateway.routes';
import { createHealthRouter } from './routes/health.routes';
import { GatewayService } from './services/gateway.service';

export function createApp() {
  const app = express();
  const { registry, middleware: metricsMiddleware } = createMetricsRegistry(env.SERVICE_NAME);
  const redis = createRedisClient(env.REDIS_URL);

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(','), credentials: true }));
  app.use(correlationMiddleware);
  app.use(metricsMiddleware);

  app.use(
    '/api/',
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX_REQUESTS,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please retry shortly.',
        },
      },
    }),
  );

  const repository = new GatewayRepository();
  const service = new GatewayService(repository);
  const controller = new GatewayController(service);

  app.use(createHealthRouter(registry));
  app.use(createDomainRouter(controller, redis));
  app.use(errorHandler);

  return { app, redis };
}
