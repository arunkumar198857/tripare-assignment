"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createActivities = createActivities;
const activity_1 = require("@temporalio/activity");
const common_1 = require("@temporalio/common");
const hotelStore_1 = require("../redis/hotelStore");
function isSupplierHotel(value) {
    const h = value;
    return (typeof h?.hotelId === 'string' &&
        typeof h.name === 'string' &&
        h.name.trim() !== '' &&
        typeof h.city === 'string' &&
        Number.isFinite(h.price) &&
        h.price >= 0 &&
        Number.isFinite(h.commissionPct));
}
function createActivities(deps) {
    return {
        async fetchSupplierHotels(supplier, city) {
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
                        throw common_1.ApplicationFailure.nonRetryable(message, 'SupplierClientError');
                    }
                    throw new Error(message);
                }
                const body = await response.json();
                if (!Array.isArray(body)) {
                    throw common_1.ApplicationFailure.nonRetryable(`${supplier} did not return an array`, 'SupplierBadResponse');
                }
                const hotels = body.filter(isSupplierHotel);
                if (hotels.length < body.length) {
                    activity_1.log.warn('Skipped malformed hotel records', {
                        supplier,
                        skipped: body.length - hotels.length,
                    });
                }
                activity_1.log.info('Fetched supplier hotels', { supplier, city, count: hotels.length });
                return hotels;
            }
            catch (err) {
                activity_1.log.warn('Supplier call failed', { supplier, city, error: err.message });
                throw err;
            }
        },
        async saveAndFilterHotels(city, offers, range) {
            try {
                const hotels = await (0, hotelStore_1.saveAndFilter)(deps.redis, city, offers, range, deps.cacheTtlSeconds);
                activity_1.log.info('Saved offers to Redis', { city, saved: offers.length, matched: hotels.length });
                return hotels;
            }
            catch (err) {
                activity_1.log.error('Redis operation failed', { city, error: err.message });
                throw err;
            }
        },
    };
}
//# sourceMappingURL=activities.js.map