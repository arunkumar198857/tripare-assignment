import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp, SuppliersUnavailableError } from '../src/api/app';
import type { HealthReport } from '../src/api/health';

const healthy = { status: 'ok' } as HealthReport;
const build = (searchHotels = vi.fn().mockResolvedValue({ hotels: [], failedSuppliers: [] })) => ({
  searchHotels,
  app: createApp({ searchHotels, health: async () => healthy }),
});

describe('GET /api/hotels', () => {
  it('normalises the city and passes the price range on', async () => {
    const { app, searchHotels } = build();
    await request(app).get('/api/hotels?city=%20Delhi&minPrice=100&maxPrice=200').expect(200, []);
    expect(searchHotels).toHaveBeenCalledWith({ city: 'delhi', minPrice: 100, maxPrice: 200 });
  });

  it.each([
    '',
    '?city=',
    '?city=a&city=b',
    '?city=delhi*',
    '?city=delhi&minPrice=abc',
    '?city=delhi&minPrice=',
    '?city=delhi&maxPrice=-1',
    '?city=delhi&minPrice=10&maxPrice=5',
  ])('rejects "%s" with 400', async (query) => {
    const { app, searchHotels } = build();
    await request(app).get(`/api/hotels${query}`).expect(400);
    expect(searchHotels).not.toHaveBeenCalled();
  });

  it('flags partial results in a header', async () => {
    const { app } = build(vi.fn().mockResolvedValue({ hotels: [], failedSuppliers: ['supplierA'] }));
    const res = await request(app).get('/api/hotels?city=delhi').expect(200);
    expect(res.headers['x-failed-suppliers']).toBe('Supplier A');
  });

  it('returns 503 when every supplier is down', async () => {
    const { app } = build(vi.fn().mockRejectedValue(new SuppliersUnavailableError('down')));
    await request(app).get('/api/hotels?city=delhi').expect(503);
  });

  it('hides unexpected error details', async () => {
    const { app } = build(vi.fn().mockRejectedValue(new Error('secret')));
    await request(app).get('/api/hotels?city=delhi').expect(500, { error: 'Internal server error' });
  });
});

describe('mock suppliers', () => {
  it('share overlapping hotel names and can be switched off', async () => {
    const { app } = build();
    const a = await request(app).get('/supplierA/hotels?city=delhi').expect(200);
    const b = await request(app).get('/supplierB/hotels?city=delhi').expect(200);
    const namesB = b.body.map((h: { name: string }) => h.name);
    expect(a.body.filter((h: { name: string }) => namesB.includes(h.name))).not.toHaveLength(0);

    await request(app).put('/supplierA/status').send({ down: true }).expect(200);
    await request(app).get('/supplierA/hotels').expect(503);
    await request(app).put('/supplierA/status').send({ down: 'yes' }).expect(400);
  });
});
