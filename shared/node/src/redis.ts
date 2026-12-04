import Redis from 'ioredis';

export function createRedisClient(redisUrl?: string): Redis {
  return new Redis(redisUrl || process.env.REDIS_URL || 'redis://localhost:6379', {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
  });
}
