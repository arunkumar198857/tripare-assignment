import { log } from '@temporalio/activity';
import { ApplicationFailure } from '@temporalio/common';
import type Redis from 'ioredis';
import { HotelOffer, PriceRange, SupplierHotel, SupplierId } from '../domain/types';
import { saveAndFilter } from '../redis/hotelStore';

export interface ActivityDependencies {
  redis: Redis;
  supplierUrls: Record<SupplierId, string>;
  supplierTimeoutMs: number;
  cacheTtlSeconds: number;
}

function isSupplierHotel(value: unknown): value is SupplierHotel {
  const h = value as Partial<SupplierHotel> | null;
  return (
    typeof h?.hotelId === 'string' &&
    typeof h.name === 'string' &&
    h.name.trim() !== '' &&
    typeof h.city === 'string' &&
    Number.isFinite(h.price) &&
    h.price! >= 0 &&
    Number.isFinite(h.commissionPct)
  );
}

export function createActivities(deps: ActivityDependencies) {
  return {
    async fetchSupplierHotels(supplier: SupplierId, city: string): Promise<SupplierHotel[]> {
      const url = new URL(deps.supplierUrls[supplier]);
      url.searchParams.set('city', city);

      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(deps.supplierTimeoutMs),
        });
        if (!response.ok) {
          const message = `${supplier} responded with HTTP ${response.status}`;
          // A 4xx (other than 429) will not succeed on retry.
          if (response.status < 500 && response.status !== 429) {
            throw ApplicationFailure.nonRetryable(message, 'SupplierClientError');
          }
          throw new Error(message);
        }

        const body: unknown = await response.json();
        if (!Array.isArray(body)) {
          throw ApplicationFailure.nonRetryable(
            `${supplier} did not return an array`,
            'SupplierBadResponse',
          );
        }

        const hotels = body.filter(isSupplierHotel);
        if (hotels.length < body.length) {
          log.warn('Skipped malformed hotel records', {
            supplier,
            skipped: body.length - hotels.length,
          });
        }
        log.info('Fetched supplier hotels', { supplier, city, count: hotels.length });
        return hotels;
      } catch (err) {
        log.warn('Supplier call failed', { supplier, city, error: (err as Error).message });
        throw err;
      }
    },

    async saveAndFilterHotels(
      city: string,
      offers: HotelOffer[],
      range: PriceRange,
    ): Promise<HotelOffer[]> {
      try {
        const hotels = await saveAndFilter(deps.redis, city, offers, range, deps.cacheTtlSeconds);
        log.info('Saved offers to Redis', { city, saved: offers.length, matched: hotels.length });
        return hotels;
      } catch (err) {
        log.error('Redis operation failed', { city, error: (err as Error).message });
        throw err;
      }
    },
  };
}

export type Activities = ReturnType<typeof createActivities>;
