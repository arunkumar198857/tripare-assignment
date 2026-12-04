"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SuppliersUnavailableError = void 0;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const types_1 = require("../domain/types");
const logger_1 = require("../logger");
const router_1 = require("../suppliers/router");
const validation_1 = require("./validation");
class SuppliersUnavailableError extends Error {
}
exports.SuppliersUnavailableError = SuppliersUnavailableError;
function createApp(deps) {
    const app = (0, express_1.default)();
    app.disable('x-powered-by');
    app.use(express_1.default.json());
    app.use((0, router_1.createSupplierRouter)());
    app.get('/api/hotels', async (req, res) => {
        const input = (0, validation_1.parseHotelQuery)(req.query);
        const { hotels, failedSuppliers } = await deps.searchHotels(input);
        if (failedSuppliers.length > 0) {
            // The body keeps the required array format, so partial results are flagged here.
            res.set('X-Failed-Suppliers', failedSuppliers.map((s) => types_1.SUPPLIER_NAMES[s]).join(', '));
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
    const onError = (err, req, res, _next) => {
        if (err instanceof validation_1.ValidationError) {
            res.status(400).json({ error: err.message });
        }
        else if (err instanceof SuppliersUnavailableError) {
            res.status(503).json({ error: err.message });
        }
        else if (err?.type === 'entity.parse.failed') {
            res.status(400).json({ error: 'Invalid JSON body' });
        }
        else {
            logger_1.logger.error({ err, path: req.originalUrl }, 'Request failed');
            res.status(500).json({ error: 'Internal server error' });
        }
    };
    app.use(onError);
    return app;
}
//# sourceMappingURL=app.js.map