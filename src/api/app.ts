import express, { ErrorRequestHandler, Express } from 'express';
import { HotelSearchInput, HotelSearchResult, SUPPLIER_NAMES } from '../domain/types';
import { logger } from '../logger';
import { createSupplierRouter } from '../suppliers/router';
import type { HealthReport } from './health';
import { parseHotelQuery, ValidationError } from './validation';

export class SuppliersUnavailableError extends Error {}

export interface AppDependencies {
  searchHotels: (input: HotelSearchInput) => Promise<HotelSearchResult>;
  health: () => Promise<HealthReport>;
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use(createSupplierRouter());

  app.get('/api/hotels', async (req, res) => {
    const input = parseHotelQuery(req.query);
    const { hotels, failedSuppliers } = await deps.searchHotels(input);
    if (failedSuppliers.length > 0) {
      // The body keeps the required array format, so partial results are flagged here.
      res.set('X-Failed-Suppliers', failedSuppliers.map((s) => SUPPLIER_NAMES[s]).join(', '));
    }
    res.json(hotels);
  });

  app.get('/health', async (_req, res) => {
    const report = await deps.health();
    res.status(report.status === 'down' ? 503 : 200).json(report);
  });

  // Liveness only: is the process serving HTTP? Used by the container health check.
  app.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const onError: ErrorRequestHandler = (err, req, res, _next) => {
    if (err instanceof ValidationError) {
      res.status(400).json({ error: err.message });
    } else if (err instanceof SuppliersUnavailableError) {
      res.status(503).json({ error: err.message });
    } else if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON body' });
    } else {
      logger.error({ err, path: req.originalUrl }, 'Request failed');
      res.status(500).json({ error: 'Internal server error' });
    }
  };
  app.use(onError);

  return app;
}
