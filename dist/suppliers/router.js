"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSupplierRouter = createSupplierRouter;
const express_1 = require("express");
const config_1 = require("../config");
const types_1 = require("../domain/types");
const logger_1 = require("../logger");
const data_1 = require("./data");
/**
 * Mock supplier APIs:
 *   GET /supplierA/hotels[?city=delhi]
 *   GET /supplierB/hotels[?city=delhi]
 * and, when mock controls are enabled, a switch to simulate an outage:
 *   PUT /supplierA/status  { "down": true }
 */
function createSupplierRouter(enableControls = config_1.config.enableMockControls) {
    const router = (0, express_1.Router)();
    const down = new Set();
    for (const id of types_1.SUPPLIER_IDS) {
        router.get(`/${id}/hotels`, (req, res) => {
            if (down.has(id)) {
                res.status(503).json({ error: `${id} is unavailable (simulated outage)` });
                return;
            }
            const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
            const hotels = data_1.SUPPLIER_HOTELS[id];
            res.json(city ? hotels.filter((h) => h.city === city) : hotels);
        });
        if (!enableControls)
            continue;
        router.put(`/${id}/status`, (req, res) => {
            const value = req.body?.down;
            if (typeof value !== 'boolean') {
                res.status(400).json({ error: 'Body must be {"down": true|false}' });
                return;
            }
            if (value)
                down.add(id);
            else
                down.delete(id);
            logger_1.logger.warn({ supplier: id, down: value }, 'Mock supplier status changed');
            res.json({ supplier: id, down: value });
        });
    }
    return router;
}
//# sourceMappingURL=router.js.map