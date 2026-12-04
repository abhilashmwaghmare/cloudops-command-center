import { Pool } from 'pg';

export function createDbPool(databaseUrl?: string): Pool {
  const connectionString =
    databaseUrl ||
    process.env.DATABASE_URL ||
    'postgresql://cloudops_admin:cloudops_local_dev_pw@localhost:5432/cloudops';

  return new Pool({
    connectionString,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}
