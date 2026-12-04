import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const { app, redis } = createApp();

async function bootstrap() {
  await redis.connect().catch((err) => logger.warn({ err }, 'Redis optional connect warning'));

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, appMode: env.APP_MODE }, 'API Gateway listening');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close(() => {
      redis.disconnect();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

void bootstrap();
