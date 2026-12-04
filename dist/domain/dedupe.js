"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hotelKey = hotelKey;
exports.selectBestOffers = selectBestOffers;
// Pure and deterministic, so it is safe to run inside the workflow.
const types_1 = require("./types");
/** "Holtin", " holtin " and "HOLTIN" are the same hotel. */
function hotelKey(name) {
    return name.trim().replace(/\s+/g, ' ').toLowerCase();
}
/**
 * Keeps the cheapest offer for each hotel name.
 * On a price tie the offer seen first wins, so callers control the tie-break by
 * the order of `results` (the workflow passes Supplier A first).
 */
function selectBestOffers(results) {
    const best = new Map();
    for (const { supplier, hotels } of results) {
        for (const hotel of hotels) {
            const key = hotelKey(hotel.name);
            const current = best.get(key);
            if (current && current.price <= hotel.price)
                continue;
            best.set(key, {
                name: hotel.name.trim(),
                price: hotel.price,
                supplier: types_1.SUPPLIER_NAMES[supplier],
                commissionPct: hotel.commissionPct,
            });
        }
    }
    return [...best.values()];
}
//# sourceMappingURL=dedupe.js.map