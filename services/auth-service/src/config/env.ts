import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  SERVICE_NAME: z.string().default('auth-service'),
  PORT: z.coerce.number().int().positive().default(8001),
  APP_MODE: z.enum(['LOCAL_MODE', 'AWS_MODE']).default('LOCAL_MODE'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  DATABASE_URL: z
    .string()
    .default('postgresql://cloudops_admin:cloudops_local_dev_pw@localhost:5432/cloudops'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('local-dev-only-jwt-access-secret-do-not-use-in-prod-01'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('local-dev-only-jwt-refresh-secret-do-not-use-in-prod-02'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  SEED_DEMO_USERS: z.string().default('true'),
});

export const env = envSchema.parse(process.env);
