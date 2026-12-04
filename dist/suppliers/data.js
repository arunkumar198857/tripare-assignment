"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPLIER_HOTELS = void 0;
const hotel = (hotelId, name, price, city, commissionPct) => ({ hotelId, name, price, city, commissionPct });
exports.SUPPLIER_HOTELS = {
    supplierA: [
        hotel('a1', 'Holtin', 6000, 'delhi', 10),
        hotel('a2', 'Radison', 5900, 'delhi', 13),
        hotel('a3', 'Taj Palace', 12500, 'delhi', 15),
        hotel('a4', 'Lemon Tree', 3200, 'delhi', 8), // only in A
        hotel('a5', 'Holtin', 7200, 'mumbai', 11),
        hotel('a6', 'Marine Bay', 8800, 'mumbai', 12),
    ],
    supplierB: [
        hotel('b1', 'Holtin', 5340, 'delhi', 20), // cheaper than A
        hotel('b2', 'Radison', 6400, 'delhi', 18), // dearer than A
        hotel('b3', 'Taj Palace', 11800, 'delhi', 17), // cheaper than A
        hotel('b4', 'Ibis', 2800, 'delhi', 9), // only in B
        hotel('b5', 'Holtin', 7500, 'mumbai', 14),
        hotel('b6', 'Sea View', 4600, 'mumbai', 10),
    ],
};
//# sourceMappingURL=data.js.map