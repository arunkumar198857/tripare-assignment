"use strict";
// Shared by the API, activities and workflow. Must stay free of Node.js imports
// because workflow code runs in Temporal's deterministic sandbox.
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALL_SUPPLIERS_FAILED = exports.SUPPLIER_NAMES = exports.SUPPLIER_IDS = void 0;
exports.SUPPLIER_IDS = ['supplierA', 'supplierB'];
exports.SUPPLIER_NAMES = {
    supplierA: 'Supplier A',
    supplierB: 'Supplier B',
};
exports.ALL_SUPPLIERS_FAILED = 'AllSuppliersFailed';
//# sourceMappingURL=types.js.map