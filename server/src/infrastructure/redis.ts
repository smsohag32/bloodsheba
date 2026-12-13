import { Redis } from 'ioredis';
import { logger } from '../common/logger.js';

export function createRedisConnection(redisUrl: string, name: string): Redis {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  client.on('connect', () => {
    logger.info('Redis connected', { connection: name });
  });

  client.on('error', (err) => {
    logger.error('Redis connection error', { connection: name, message: err.message });
  });

  return client;
}
