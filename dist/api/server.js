"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@temporalio/client");
const config_1 = require("../config");
const logger_1 = require("../logger");
const client_2 = require("../redis/client");
const app_1 = require("./app");
const health_1 = require("./health");
const search_1 = require("./search");
async function main() {
    const redis = (0, client_2.createRedis)();
    // Lazy: the API (and its mock suppliers) can start before Temporal is ready.
    const connection = client_1.Connection.lazy({ address: config_1.config.temporalAddress });
    const client = new client_1.Client({ connection, namespace: config_1.config.temporalNamespace });
    const app = (0, app_1.createApp)({
        searchHotels: (0, search_1.createHotelSearch)(client, config_1.config.taskQueue),
        health: () => (0, health_1.checkHealth)({
            supplierUrls: config_1.config.supplierUrls,
            timeoutMs: config_1.config.supplierTimeoutMs,
            pingRedis: () => redis.ping(),
            pingTemporal: () => connection.workflowService.getSystemInfo({}),
        }),
    });
    const server = app.listen(config_1.config.port, (err) => {
        if (err)
            throw err;
        logger_1.logger.info({ port: config_1.config.port }, 'API listening');
    });
    const shutdown = (signal) => {
        logger_1.logger.info({ signal }, 'Shutting down');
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
    logger_1.logger.fatal({ err }, 'API failed to start');
    process.exit(1);
});
//# sourceMappingURL=server.js.map