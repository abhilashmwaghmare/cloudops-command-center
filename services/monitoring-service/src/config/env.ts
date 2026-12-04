import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  SERVICE_NAME: z.string().default('monitoring-service'),
  PORT: z.coerce.number().int().positive().default(8003),
  APP_MODE: z.enum(['LOCAL_MODE', 'AWS_MODE']).default('LOCAL_MODE'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  DATABASE_URL: z
    .string()
    .default('postgresql://cloudops_admin:cloudops_local_dev_pw@localhost:5432/cloudops'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  KAFKA_ENABLED: z.string().default('false'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  SIMULATOR_ENABLED: z.string().default('true'),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(1000).max(60000).default(5000),
  AWS_REGION: z.string().default('us-east-1'),
  AWS_CLOUDWATCH_ENABLED: z.string().default('false'),
  AWS_CLOUDWATCH_NAMESPACE: z.string().default('AWS/EC2'),
  AWS_INSTANCE_ID: z.string().default(''),
});

export const env = envSchema.parse(process.env);
