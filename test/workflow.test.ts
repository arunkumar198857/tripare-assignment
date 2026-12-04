import { ApplicationFailure } from '@temporalio/common';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HotelOffer, SupplierId } from '../src/domain/types';
import { SUPPLIER_HOTELS } from '../src/suppliers/data';
import { hotelSearchWorkflow } from '../src/temporal/workflows';

// Runs the real workflow on a Temporal test server (downloaded on first run),
// with activities replaced by fakes. Redis behaviour is covered by Postman.
let env: TestWorkflowEnvironment;

beforeAll(async () => {
  env = await TestWorkflowEnvironment.createTimeSkipping();
});
afterAll(async () => {
  await env?.teardown();
});

async function run(down: SupplierId[]) {
  const saved: HotelOffer[][] = [];
  const worker = await Worker.create({
    connection: env.nativeConnection,
    taskQueue: 'test',
    workflowsPath: require.resolve('../src/temporal/workflows.ts'),
    activities: {
      async fetchSupplierHotels(supplier: SupplierId, city: string) {
        if (down.includes(supplier)) throw ApplicationFailure.nonRetryable('down');
        return SUPPLIER_HOTELS[supplier].filter((h) => h.city === city);
      },
      async saveAndFilterHotels(_city: string, offers: HotelOffer[]) {
        saved.push(offers);
        return offers;
      },
    },
  });
  const result = await worker.runUntil(
    env.client.workflow.execute(hotelSearchWorkflow, {
      taskQueue: 'test',
      workflowId: `test-${Math.random()}`,
      args: [{ city: 'delhi' }],
    }),
  );
  return { result, saved };
}

describe('hotelSearchWorkflow', () => {
  it('returns and saves the best offer per hotel', async () => {
    const { result, saved } = await run([]);
    expect(result.failedSuppliers).toEqual([]);
    expect(result.hotels).toHaveLength(5);
    expect(result.hotels.find((h) => h.name === 'Holtin')?.supplier).toBe('Supplier B');
    expect(saved).toEqual([result.hotels]);
  });

  it('returns partial results when one supplier is down', async () => {
    const { result } = await run(['supplierB']);
    expect(result.failedSuppliers).toEqual(['supplierB']);
    expect(result.hotels.every((h) => h.supplier === 'Supplier A')).toBe(true);
  });

  it('fails when every supplier is down', async () => {
    await expect(run(['supplierA', 'supplierB'])).rejects.toMatchObject({
      cause: { type: 'AllSuppliersFailed' },
    });
  });
});
