"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationError = void 0;
exports.parseHotelQuery = parseHotelQuery;
class ValidationError extends Error {
}
exports.ValidationError = ValidationError;
const CITY_PATTERN = /^[\p{L}][\p{L} .'-]{0,63}$/u;
const PRICE_PATTERN = /^\d+(\.\d+)?$/;
function parsePrice(name, raw) {
    if (raw === undefined)
        return undefined;
    const value = typeof raw === 'string' && PRICE_PATTERN.test(raw) ? Number(raw) : NaN;
    if (!Number.isFinite(value)) {
        throw new ValidationError(`${name} must be a non-negative number`);
    }
    return value;
}
function parseHotelQuery(query) {
    const city = typeof query.city === 'string' ? query.city.trim().toLowerCase() : '';
    if (!city)
        throw new ValidationError('Query parameter "city" is required');
    if (!CITY_PATTERN.test(city))
        throw new ValidationError('Query parameter "city" is invalid');
    const minPrice = parsePrice('minPrice', query.minPrice);
    const maxPrice = parsePrice('maxPrice', query.maxPrice);
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
        throw new ValidationError('minPrice cannot be greater than maxPrice');
    }
    return { city, minPrice, maxPrice };
}
//# sourceMappingURL=validation.js.map