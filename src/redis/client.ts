import Redis from 'ioredis';
import { config } from '../config';
import { logger } from '../logger';

export function createRedis(url = config.redisUrl): Redis {
  // Fail commands quickly when Redis is unreachable; Temporal handles retries.
  const redis = new Redis(url, { maxRetriesPerRequest: 1, commandTimeout: 2000 });
  redis.on('error', (err) => logger.error({ err: err.message }, 'Redis connection error'));
  return redis;
}
