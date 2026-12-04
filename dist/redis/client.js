"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRedis = createRedis;
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("../config");
const logger_1 = require("../logger");
function createRedis(url = config_1.config.redisUrl) {
    // Fail commands quickly when Redis is unreachable; Temporal handles retries.
    const redis = new ioredis_1.default(url, { maxRetriesPerRequest: 1, commandTimeout: 2000 });
    redis.on('error', (err) => logger_1.logger.error({ err: err.message }, 'Redis connection error'));
    return redis;
}
//# sourceMappingURL=client.js.map