import { describe, expect, it } from 'vitest';
import { selectBestOffers } from '../src/domain/dedupe';
import { SupplierHotel } from '../src/domain/types';

const h = (name: string, price: number, commissionPct = 10): SupplierHotel => ({
  hotelId: `${name}-${price}`,
  name,
  price,
  city: 'delhi',
  commissionPct,
});

const run = (a: SupplierHotel[], b: SupplierHotel[]) =>
  selectBestOffers([
    { supplier: 'supplierA', hotels: a },
    { supplier: 'supplierB', hotels: b },
  ]);

describe('selectBestOffers', () => {
  it('picks the cheaper offer, whichever supplier has it', () => {
    expect(run([h('Holtin', 6000), h('Radison', 5900, 13)], [h('Holtin', 5340, 20), h('Radison', 6400)])).toEqual([
      { name: 'Holtin', price: 5340, supplier: 'Supplier B', commissionPct: 20 },
      { name: 'Radison', price: 5900, supplier: 'Supplier A', commissionPct: 13 },
    ]);
  });

  it('keeps hotels returned by only one supplier', () => {
    expect(run([h('OnlyA', 1)], [h('OnlyB', 2)]).map((o) => o.name)).toEqual(['OnlyA', 'OnlyB']);
  });

  it('matches names ignoring case and extra spaces', () => {
    expect(run([h('Taj  Palace', 200)], [h(' taj palace ', 100)])).toHaveLength(1);
  });

  it('prefers Supplier A on a price tie', () => {
    expect(run([h('X', 100)], [h('X', 100)])[0]?.supplier).toBe('Supplier A');
  });

  it('returns an empty list when there are no hotels', () => {
    expect(run([], [])).toEqual([]);
  });
});
