import { DefaultLogger, NativeConnection, Runtime, Worker } from '@temporalio/worker';
import { config } from '../config';
import { logger } from '../logger';
import { createRedis } from '../redis/client';
import { createActivities } from './activities';

async function main(): Promise<void> {
  // Route Temporal SDK, activity and workflow logs through the app logger.
  Runtime.install({
    logger: new DefaultLogger('INFO', ({ level, message, meta }) => {
      const method = level.toLowerCase() as 'trace' | 'debug' | 'info' | 'warn' | 'error';
      logger[method]({ ...meta }, message);
    }),
  });

  const redis = createRedis();
  const connection = await NativeConnection.connect({ address: config.temporalAddress });

  try {
    const worker = await Worker.create({
      connection,
      namespace: config.temporalNamespace,
      taskQueue: config.taskQueue,
      workflowsPath: require.resolve('./workflows'),
      activities: createActivities({
        redis,
        supplierUrls: config.supplierUrls,
        supplierTimeoutMs: config.supplierTimeoutMs,
        cacheTtlSeconds: config.cacheTtlSeconds,
      }),
    });
    logger.info({ taskQueue: config.taskQueue }, 'Worker started');
    await worker.run(); // resolves after SIGINT / SIGTERM once tasks have drained
  } finally {
    await connection.close();
    redis.disconnect();
  }
}

main().catch((err) => {
  logger.fatal({ err }, 'Worker failed');
  process.exit(1);
});
