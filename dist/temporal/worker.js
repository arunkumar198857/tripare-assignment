"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const worker_1 = require("@temporalio/worker");
const config_1 = require("../config");
const logger_1 = require("../logger");
const client_1 = require("../redis/client");
const activities_1 = require("./activities");
async function main() {
    // Route Temporal SDK, activity and workflow logs through the app logger.
    worker_1.Runtime.install({
        logger: new worker_1.DefaultLogger('INFO', ({ level, message, meta }) => {
            const method = level.toLowerCase();
            logger_1.logger[method]({ ...meta }, message);
        }),
    });
    const redis = (0, client_1.createRedis)();
    const connection = await worker_1.NativeConnection.connect({ address: config_1.config.temporalAddress });
    try {
        const worker = await worker_1.Worker.create({
            connection,
            namespace: config_1.config.temporalNamespace,
            taskQueue: config_1.config.taskQueue,
            workflowsPath: require.resolve('./workflows'),
            activities: (0, activities_1.createActivities)({
                redis,
                supplierUrls: config_1.config.supplierUrls,
                supplierTimeoutMs: config_1.config.supplierTimeoutMs,
                cacheTtlSeconds: config_1.config.cacheTtlSeconds,
            }),
        });
        logger_1.logger.info({ taskQueue: config_1.config.taskQueue }, 'Worker started');
        await worker.run(); // resolves after SIGINT / SIGTERM once tasks have drained
    }
    finally {
        await connection.close();
        redis.disconnect();
    }
}
main().catch((err) => {
    logger_1.logger.fatal({ err }, 'Worker failed');
    process.exit(1);
});
//# sourceMappingURL=worker.js.map