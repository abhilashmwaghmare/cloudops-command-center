import { createLogger } from '@cloudops/shared';
import { createApp } from './app';
import { env } from './config/env';

const logger = createLogger(env.SERVICE_NAME);
const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, appMode: env.APP_MODE }, 'Microservice started');
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Graceful shutdown initiated');
  server.close(() => {
    logger.info('HTTP server closed cleanly');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
