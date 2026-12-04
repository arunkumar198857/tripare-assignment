"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
function positiveInt(name, fallback) {
    const raw = process.env[name];
    if (raw === undefined || raw === '')
        return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value <= 0) {
        throw new Error(`Environment variable ${name} must be a positive integer, got "${raw}"`);
    }
    return value;
}
const port = positiveInt('PORT', 3000);
exports.config = {
    port,
    temporalAddress: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233',
    temporalNamespace: process.env.TEMPORAL_NAMESPACE ?? 'default',
    taskQueue: process.env.TASK_QUEUE ?? 'hotel-offers',
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
    supplierUrls: {
        supplierA: process.env.SUPPLIER_A_URL ?? `http://localhost:${port}/supplierA/hotels`,
        supplierB: process.env.SUPPLIER_B_URL ?? `http://localhost:${port}/supplierB/hotels`,
    },
    supplierTimeoutMs: positiveInt('SUPPLIER_TIMEOUT_MS', 3000),
    cacheTtlSeconds: positiveInt('CACHE_TTL_SECONDS', 300),
    /** Allows the mock suppliers to be switched off at runtime, to demo outages. */
    enableMockControls: (process.env.ENABLE_MOCK_CONTROLS ?? 'true') === 'true',
};
//# sourceMappingURL=config.js.map