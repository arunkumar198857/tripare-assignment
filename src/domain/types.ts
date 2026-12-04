// Shared by the API, activities and workflow. Must stay free of Node.js imports
// because workflow code runs in Temporal's deterministic sandbox.

export const SUPPLIER_IDS = ['supplierA', 'supplierB'] as const;
export type SupplierId = (typeof SUPPLIER_IDS)[number];

export const SUPPLIER_NAMES: Record<SupplierId, string> = {
  supplierA: 'Supplier A',
  supplierB: 'Supplier B',
};

/** A hotel exactly as a supplier returns it. */
export interface SupplierHotel {
  hotelId: string;
  name: string;
  price: number;
  city: string;
  commissionPct: number;
}

/** A hotel as returned to API clients. */
export interface HotelOffer {
  name: string;
  price: number;
  supplier: string;
  commissionPct: number;
}

export interface PriceRange {
  minPrice?: number;
  maxPrice?: number;
}

export interface HotelSearchInput extends PriceRange {
  city: string;
}

export interface HotelSearchResult {
  hotels: HotelOffer[];
  /** Suppliers that could not be reached; results are partial when non-empty. */
  failedSuppliers: SupplierId[];
}

export const ALL_SUPPLIERS_FAILED = 'AllSuppliersFailed';
