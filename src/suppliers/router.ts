import { Router } from 'express';
import { config } from '../config';
import { SUPPLIER_IDS, SupplierId } from '../domain/types';
import { logger } from '../logger';
import { SUPPLIER_HOTELS } from './data';

/**
 * Mock supplier APIs:
 *   GET /supplierA/hotels[?city=delhi]
 *   GET /supplierB/hotels[?city=delhi]
 * and, when mock controls are enabled, a switch to simulate an outage:
 *   PUT /supplierA/status  { "down": true }
 */
export function createSupplierRouter(enableControls = config.enableMockControls): Router {
  const router = Router();
  const down = new Set<SupplierId>();

  for (const id of SUPPLIER_IDS) {
    router.get(`/${id}/hotels`, (req, res) => {
      if (down.has(id)) {
        res.status(503).json({ error: `${id} is unavailable (simulated outage)` });
        return;
      }
      const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
      const hotels = SUPPLIER_HOTELS[id];
      res.json(city ? hotels.filter((h) => h.city === city) : hotels);
    });

    if (!enableControls) continue;

    router.put(`/${id}/status`, (req, res) => {
      const value: unknown = req.body?.down;
      if (typeof value !== 'boolean') {
        res.status(400).json({ error: 'Body must be {"down": true|false}' });
        return;
      }
      if (value) down.add(id);
      else down.delete(id);
      logger.warn({ supplier: id, down: value }, 'Mock supplier status changed');
      res.json({ supplier: id, down: value });
    });
  }

  return router;
}
