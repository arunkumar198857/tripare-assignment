import { ApplicationFailure, log, proxyActivities } from '@temporalio/workflow';
import { selectBestOffers, SupplierResult } from '../domain/dedupe';
import {
  ALL_SUPPLIERS_FAILED,
  HotelSearchInput,
  HotelSearchResult,
  SUPPLIER_IDS,
  SupplierId,
} from '../domain/types';
import type { Activities } from './activities';

// Retries are kept short because an HTTP client is waiting for the answer.
const { fetchSupplierHotels } = proxyActivities<Activities>({
  startToCloseTimeout: '5s',
  scheduleToCloseTimeout: '12s',
  retry: { initialInterval: '200ms', backoffCoefficient: 2, maximumAttempts: 3 },
});

const { saveAndFilterHotels } = proxyActivities<Activities>({
  startToCloseTimeout: '5s',
  scheduleToCloseTimeout: '10s',
  retry: { initialInterval: '200ms', backoffCoefficient: 2, maximumAttempts: 3 },
});

export async function hotelSearchWorkflow(input: HotelSearchInput): Promise<HotelSearchResult> {
  const { city, minPrice, maxPrice } = input;
  log.info('Hotel search started', { city, minPrice, maxPrice });

  // Both suppliers are called in parallel; one failing does not cancel the other.
  const settled = await Promise.allSettled(
    SUPPLIER_IDS.map((supplier) => fetchSupplierHotels(supplier, city)),
  );

  const results: SupplierResult[] = [];
  const failedSuppliers: SupplierId[] = [];
  settled.forEach((outcome, i) => {
    const supplier = SUPPLIER_IDS[i]!;
    if (outcome.status === 'fulfilled') {
      results.push({ supplier, hotels: outcome.value });
    } else {
      failedSuppliers.push(supplier);
      log.warn('Continuing without supplier', { supplier, error: String(outcome.reason) });
    }
  });

  // An outage of every supplier is an error, not an empty result.
  if (results.length === 0) {
    throw ApplicationFailure.nonRetryable('All suppliers are unavailable', ALL_SUPPLIERS_FAILED);
  }

  const offers = selectBestOffers(results);
  const hotels = await saveAndFilterHotels(city, offers, { minPrice, maxPrice });

  log.info('Hotel search completed', { city, returned: hotels.length, failedSuppliers });
  return { hotels, failedSuppliers };
}
