import { Client, Connection } from '@temporalio/client';
import { config } from '../config';
import { logger } from '../logger';
import { createRedis } from '../redis/client';
import { createApp } from './app';
import { checkHealth } from './health';
import { createHotelSearch } from './search';

async function main(): Promise<void> {
  const redis = createRedis();
  // Lazy: the API (and its mock suppliers) can start before Temporal is ready.
  const connection = Connection.lazy({ address: config.temporalAddress });
  const client = new Client({ connection, namespace: config.temporalNamespace });

  const app = createApp({
    searchHotels: createHotelSearch(client, config.taskQueue),
    health: () =>
      checkHealth({
        supplierUrls: config.supplierUrls,
        timeoutMs: config.supplierTimeoutMs,
        pingRedis: () => redis.ping(),
        pingTemporal: () => connection.workflowService.getSystemInfo({}),
      }),
  });

  const server = app.listen(config.port, (err) => {
    if (err) throw err;
    logger.info({ port: config.port }, 'API listening');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close(async () => {
      await connection.close();
      redis.disconnect();
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.fatal({ err }, 'API failed to start');
  process.exit(1);
});
