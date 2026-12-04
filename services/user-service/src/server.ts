import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const { app, db } = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, appMode: env.APP_MODE }, 'User service started');
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Shutting down user-service');
  server.close(async () => {
    await db.end();
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
