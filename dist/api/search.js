"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createHotelSearch = createHotelSearch;
const node_crypto_1 = require("node:crypto");
const client_1 = require("@temporalio/client");
const common_1 = require("@temporalio/common");
const types_1 = require("../domain/types");
const app_1 = require("./app");
/** Runs the search workflow and waits for its result. */
function createHotelSearch(client, taskQueue) {
    return async (input) => {
        try {
            return await client.workflow.execute('hotelSearchWorkflow', {
                taskQueue,
                workflowId: `hotel-search-${input.city.replace(/\s+/g, '-')}-${(0, node_crypto_1.randomUUID)()}`,
                args: [input],
                // Without this a request would hang for ever if no worker were running.
                workflowExecutionTimeout: '30s',
            });
        }
        catch (err) {
            if (err instanceof client_1.WorkflowFailedError &&
                err.cause instanceof common_1.ApplicationFailure &&
                err.cause.type === types_1.ALL_SUPPLIERS_FAILED) {
                throw new app_1.SuppliersUnavailableError(err.cause.message);
            }
            throw err;
        }
    };
}
//# sourceMappingURL=search.js.map