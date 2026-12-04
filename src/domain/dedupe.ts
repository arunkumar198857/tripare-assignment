// Pure and deterministic, so it is safe to run inside the workflow.
import { HotelOffer, SupplierHotel, SupplierId, SUPPLIER_NAMES } from './types';

export interface SupplierResult {
  supplier: SupplierId;
  hotels: SupplierHotel[];
}

/** "Holtin", " holtin " and "HOLTIN" are the same hotel. */
export function hotelKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Keeps the cheapest offer for each hotel name.
 * On a price tie the offer seen first wins, so callers control the tie-break by
 * the order of `results` (the workflow passes Supplier A first).
 */
export function selectBestOffers(results: SupplierResult[]): HotelOffer[] {
  const best = new Map<string, HotelOffer>();

  for (const { supplier, hotels } of results) {
    for (const hotel of hotels) {
      const key = hotelKey(hotel.name);
      const current = best.get(key);
      if (current && current.price <= hotel.price) continue;

      best.set(key, {
        name: hotel.name.trim(),
        price: hotel.price,
        supplier: SUPPLIER_NAMES[supplier],
        commissionPct: hotel.commissionPct,
      });
    }
  }

  return [...best.values()];
}
