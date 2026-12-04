import http from 'node:http';
import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const { app, db, eventBus, socketHub, service } = createApp();
const httpServer = http.createServer(app);
socketHub.attach(httpServer);

async function bootstrap() {
  await eventBus
    .connect()
    .then(() => service.startEventConsumers())
    .catch((err) => logger.warn({ err }, 'Notification EventBus optional connect warning'));

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, appMode: env.APP_MODE, emailProvider: env.EMAIL_PROVIDER }, 'Notification & Socket.IO service started');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down notification-service');
    httpServer.close(async () => {
      await eventBus.disconnect().catch(() => undefined);
      await db.end();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

void bootstrap();
