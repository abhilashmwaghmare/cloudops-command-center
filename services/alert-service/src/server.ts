import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const { app, db, eventBus, service } = createApp();

async function bootstrap() {
  await eventBus
    .connect()
    .then(() => service.startEventConsumer())
    .catch((err) => logger.warn({ err }, 'Alert EventBus optional connect warning'));

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, appMode: env.APP_MODE }, 'Alert service started');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down alert-service');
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
