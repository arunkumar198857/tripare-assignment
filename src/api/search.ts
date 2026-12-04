import { randomUUID } from 'node:crypto';
import { Client, WorkflowFailedError } from '@temporalio/client';
import { ApplicationFailure } from '@temporalio/common';
import { ALL_SUPPLIERS_FAILED, HotelSearchInput, HotelSearchResult } from '../domain/types';
import type { hotelSearchWorkflow } from '../temporal/workflows';
import { SuppliersUnavailableError } from './app';

/** Runs the search workflow and waits for its result. */
export function createHotelSearch(client: Client, taskQueue: string) {
  return async (input: HotelSearchInput): Promise<HotelSearchResult> => {
    try {
      return await client.workflow.execute<typeof hotelSearchWorkflow>('hotelSearchWorkflow', {
        taskQueue,
        workflowId: `hotel-search-${input.city.replace(/\s+/g, '-')}-${randomUUID()}`,
        args: [input],
        // Without this a request would hang for ever if no worker were running.
        workflowExecutionTimeout: '30s',
      });
    } catch (err) {
      if (
        err instanceof WorkflowFailedError &&
        err.cause instanceof ApplicationFailure &&
        err.cause.type === ALL_SUPPLIERS_FAILED
      ) {
        throw new SuppliersUnavailableError(err.cause.message);
      }
      throw err;
    }
  };
}
