import { SUPPLIER_IDS, SupplierId } from '../domain/types';

export interface CheckResult {
  status: 'up' | 'down';
  latencyMs: number;
  error?: string;
}

export interface HealthReport {
  status: 'ok' | 'degraded' | 'down';
  suppliers: Record<SupplierId, CheckResult>;
  dependencies: { redis: CheckResult; temporal: CheckResult };
}

export interface HealthDependencies {
  supplierUrls: Record<SupplierId, string>;
  timeoutMs: number;
  pingRedis: () => Promise<unknown>;
  pingTemporal: () => Promise<unknown>;
}

async function check(probe: () => Promise<unknown>, timeoutMs: number): Promise<CheckResult> {
  const start = Date.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      probe(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Timed out')), timeoutMs);
      }),
    ]);
    return { status: 'up', latencyMs: Date.now() - start };
  } catch (err) {
    return { status: 'down', latencyMs: Date.now() - start, error: (err as Error).message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * ok       - everything is up
 * degraded - one supplier is down; searches still return partial results
 * down     - searches cannot succeed (no suppliers, Redis down or Temporal down)
 */
export async function checkHealth(deps: HealthDependencies): Promise<HealthReport> {
  const pingSupplier = (id: SupplierId) => async () => {
    const response = await fetch(deps.supplierUrls[id], {
      signal: AbortSignal.timeout(deps.timeoutMs),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  };

  const [supplierA, supplierB, redis, temporal] = await Promise.all([
    ...SUPPLIER_IDS.map((id) => check(pingSupplier(id), deps.timeoutMs)),
    check(deps.pingRedis, deps.timeoutMs),
    check(deps.pingTemporal, deps.timeoutMs),
  ]);

  const suppliers = { supplierA: supplierA!, supplierB: supplierB! };
  const suppliersUp = Object.values(suppliers).filter((s) => s.status === 'up').length;
  const infraUp = redis!.status === 'up' && temporal!.status === 'up';

  return {
    status: !infraUp || suppliersUp === 0 ? 'down' : suppliersUp < 2 ? 'degraded' : 'ok',
    suppliers,
    dependencies: { redis: redis!, temporal: temporal! },
  };
}
