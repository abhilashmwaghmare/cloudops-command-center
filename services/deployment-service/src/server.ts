import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const { app, db, eventBus } = createApp();

async function bootstrap() {
  await eventBus.connect().catch((err) => logger.warn({ err }, 'Deployment EventBus optional connect warning'));

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, appMode: env.APP_MODE }, 'Deployment service started');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down deployment-service');
    server.close(async () => {
      await eventBus.disconnect().catch(() => undefined);
      await db.end();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

void bootstrap();
