import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const { app, db, redis, service } = createApp();

async function bootstrap() {
  await redis.connect().catch((err) => logger.warn({ err }, 'Redis optional connect warning'));
  await service.ensureDemoUsers().catch((err) => logger.warn({ err }, 'Demo user seed skipped'));

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, appMode: env.APP_MODE }, 'Auth service started');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down auth-service');
    server.close(async () => {
      redis.disconnect();
      await db.end();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void bootstrap();
