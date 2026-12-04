import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  SERVICE_NAME: z.string().default('api-gateway'),
  PORT: z.coerce.number().int().positive().default(8000),
  APP_MODE: z.enum(['LOCAL_MODE', 'AWS_MODE']).default('LOCAL_MODE'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('local-dev-only-jwt-access-secret-do-not-use-in-prod-01'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(300),

  AUTH_SERVICE_URL: z.string().default('http://auth-service:8001'),
  USER_SERVICE_URL: z.string().default('http://user-service:8002'),
  MONITORING_SERVICE_URL: z.string().default('http://monitoring-service:8003'),
  ALERT_SERVICE_URL: z.string().default('http://alert-service:8004'),
  DEPLOYMENT_SERVICE_URL: z.string().default('http://deployment-service:8005'),
  INCIDENT_SERVICE_URL: z.string().default('http://incident-service:8006'),
  LOG_SERVICE_URL: z.string().default('http://log-service:8007'),
  ANALYTICS_SERVICE_URL: z.string().default('http://analytics-service:8008'),
  NOTIFICATION_SERVICE_URL: z.string().default('http://notification-service:8009'),
});

export const env = envSchema.parse(process.env);
