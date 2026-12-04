import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  SERVICE_NAME: z.string().default('notification-service'),
  PORT: z.coerce.number().int().positive().default(8009),
  APP_MODE: z.enum(['LOCAL_MODE', 'AWS_MODE']).default('LOCAL_MODE'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  DATABASE_URL: z
    .string()
    .default('postgresql://cloudops_admin:cloudops_local_dev_pw@localhost:5432/cloudops'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  KAFKA_ENABLED: z.string().default('false'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  EMAIL_PROVIDER: z.enum(['mock', 'smtp']).default('mock'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('alerts@cloudops.local'),
});

export const env = envSchema.parse(process.env);
