import type Redis from 'ioredis';
import { HotelOffer, PriceRange } from '../domain/types';

export const cacheKey = (city: string): string => `hotels:${city}`;

/**
 * Saves a city's de-duplicated offers as a sorted set (score = price) and reads
 * back the requested price range with ZRANGEBYSCORE, so Redis does the filtering.
 *
 * Everything runs in one MULTI/EXEC transaction: concurrent searches for the
 * same city can never observe a half-written or mixed list.
 */
export async function saveAndFilter(
  redis: Redis,
  city: string,
  offers: HotelOffer[],
  range: PriceRange,
  ttlSeconds: number,
): Promise<HotelOffer[]> {
  const key = cacheKey(city);
  const tx = redis.multi().del(key); // drop hotels that are no longer offered

  if (offers.length > 0) {
    tx.zadd(key, ...offers.flatMap((o) => [o.price, JSON.stringify(o)]));
    tx.expire(key, ttlSeconds);
  }
  tx.zrangebyscore(key, range.minPrice ?? '-inf', range.maxPrice ?? '+inf');

  const replies = await tx.exec();
  if (!replies) throw new Error('Redis transaction was aborted');
  const failed = replies.find(([err]) => err);
  if (failed) throw failed[0];

  const members = replies[replies.length - 1]![1] as string[];
  return members.map((m) => JSON.parse(m) as HotelOffer);
}
