"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkHealth = checkHealth;
const types_1 = require("../domain/types");
async function check(probe, timeoutMs) {
    const start = Date.now();
    let timer;
    try {
        await Promise.race([
            probe(),
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error('Timed out')), timeoutMs);
            }),
        ]);
        return { status: 'up', latencyMs: Date.now() - start };
    }
    catch (err) {
        return { status: 'down', latencyMs: Date.now() - start, error: err.message };
    }
    finally {
        clearTimeout(timer);
    }
}
/**
 * ok       - everything is up
 * degraded - one supplier is down; searches still return partial results
 * down     - searches cannot succeed (no suppliers, Redis down or Temporal down)
 */
async function checkHealth(deps) {
    const pingSupplier = (id) => async () => {
        const response = await fetch(deps.supplierUrls[id], {
            signal: AbortSignal.timeout(deps.timeoutMs),
        });
        await response.body?.cancel();
        if (!response.ok)
            throw new Error(`HTTP ${response.status}`);
    };
    const [supplierA, supplierB, redis, temporal] = await Promise.all([
        ...types_1.SUPPLIER_IDS.map((id) => check(pingSupplier(id), deps.timeoutMs)),
        check(deps.pingRedis, deps.timeoutMs),
        check(deps.pingTemporal, deps.timeoutMs),
    ]);
    const suppliers = { supplierA: supplierA, supplierB: supplierB };
    const suppliersUp = Object.values(suppliers).filter((s) => s.status === 'up').length;
    const infraUp = redis.status === 'up' && temporal.status === 'up';
    return {
        status: !infraUp || suppliersUp === 0 ? 'down' : suppliersUp < 2 ? 'degraded' : 'ok',
        suppliers,
        dependencies: { redis: redis, temporal: temporal },
    };
}
//# sourceMappingURL=health.js.map