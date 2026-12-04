"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hotelSearchWorkflow = hotelSearchWorkflow;
const workflow_1 = require("@temporalio/workflow");
const dedupe_1 = require("../domain/dedupe");
const types_1 = require("../domain/types");
// Retries are kept short because an HTTP client is waiting for the answer.
const { fetchSupplierHotels } = (0, workflow_1.proxyActivities)({
    startToCloseTimeout: '5s',
    scheduleToCloseTimeout: '12s',
    retry: { initialInterval: '200ms', backoffCoefficient: 2, maximumAttempts: 3 },
});
const { saveAndFilterHotels } = (0, workflow_1.proxyActivities)({
    startToCloseTimeout: '5s',
    scheduleToCloseTimeout: '10s',
    retry: { initialInterval: '200ms', backoffCoefficient: 2, maximumAttempts: 3 },
});
async function hotelSearchWorkflow(input) {
    const { city, minPrice, maxPrice } = input;
    workflow_1.log.info('Hotel search started', { city, minPrice, maxPrice });
    // Both suppliers are called in parallel; one failing does not cancel the other.
    const settled = await Promise.allSettled(types_1.SUPPLIER_IDS.map((supplier) => fetchSupplierHotels(supplier, city)));
    const results = [];
    const failedSuppliers = [];
    settled.forEach((outcome, i) => {
        const supplier = types_1.SUPPLIER_IDS[i];
        if (outcome.status === 'fulfilled') {
            results.push({ supplier, hotels: outcome.value });
        }
        else {
            failedSuppliers.push(supplier);
            workflow_1.log.warn('Continuing without supplier', { supplier, error: String(outcome.reason) });
        }
    });
    // An outage of every supplier is an error, not an empty result.
    if (results.length === 0) {
        throw workflow_1.ApplicationFailure.nonRetryable('All suppliers are unavailable', types_1.ALL_SUPPLIERS_FAILED);
    }
    const offers = (0, dedupe_1.selectBestOffers)(results);
    const hotels = await saveAndFilterHotels(city, offers, { minPrice, maxPrice });
    workflow_1.log.info('Hotel search completed', { city, returned: hotels.length, failedSuppliers });
    return { hotels, failedSuppliers };
}
//# sourceMappingURL=workflows.js.map