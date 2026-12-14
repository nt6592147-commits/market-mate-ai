import { Market, MeasurementUnit, Product, ProductOffer, Seller } from '../types';
import { areUnitsComparable } from './format';

export interface EnrichedOffer extends ProductOffer {
  productName: string;
  sellerName: string;
  sellerRating: number;
  sellerVerification: Seller['verificationStatus'];
  marketName: string;
}

export interface UnitComparisonGroup {
  unit: MeasurementUnit;
  offers: EnrichedOffer[];
  lowestOffer: EnrichedOffer;
  highestOffer: EnrichedOffer;
  maxSavings: number; // Only non-zero when >= 2 offers share this exact unit
  comparableCount: number;
}

export interface ProductComparisonResult {
  product: Product;
  allOffers: EnrichedOffer[];
  unitGroups: UnitComparisonGroup[];
  hasMixedUnits: boolean;
  primaryGroup: UnitComparisonGroup | null;
}

export function enrichOffers(
  offers: ProductOffer[],
  products: Product[],
  sellers: Seller[],
  markets: Market[]
): EnrichedOffer[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const sellerMap = new Map(sellers.map((s) => [s.id, s]));
  const marketMap = new Map(markets.map((m) => [m.id, m]));

  return offers
    .filter((o) => o.active)
    .map((offer) => {
      const product = productMap.get(offer.productId);
      const seller = sellerMap.get(offer.sellerId);
      const market = marketMap.get(offer.marketId);
      return {
        ...offer,
        productName: product?.name ?? 'Unknown Product',
        sellerName: seller?.businessName ?? 'Demo Seller',
        sellerRating: seller?.rating ?? 4.5,
        sellerVerification: seller?.verificationStatus ?? 'Unverified Demo',
        marketName: market?.name ?? 'Calabar Market',
      };
    });
}

/**
 * Compares all active offers for a product strictly grouped by equivalent measurement units.
 * Never calculates savings or declares a "lowest price" across non-comparable units
 * (for example, 1 mudu vs 5kg bag vs 50kg bag).
 */
export function buildProductComparison(
  product: Product,
  offers: ProductOffer[],
  sellers: Seller[],
  markets: Market[]
): ProductComparisonResult {
  const enriched = enrichOffers(
    offers.filter((o) => o.productId === product.id && o.active),
    [product],
    sellers,
    markets
  );

  const grouped = new Map<MeasurementUnit, EnrichedOffer[]>();
  for (const offer of enriched) {
    const existing = grouped.get(offer.unit) ?? [];
    existing.push(offer);
    grouped.set(offer.unit, existing);
  }

  const unitGroups: UnitComparisonGroup[] = Array.from(grouped.entries())
    .map(([unit, groupOffers]) => {
      const sorted = [...groupOffers].sort((a, b) => a.price - b.price);
      const lowestOffer = sorted[0];
      const highestOffer = sorted[sorted.length - 1];
      const maxSavings =
        sorted.length >= 2 && areUnitsComparable(lowestOffer.unit, highestOffer.unit)
          ? Math.max(0, highestOffer.price - lowestOffer.price)
          : 0;
      return {
        unit,
        offers: sorted,
        lowestOffer,
        highestOffer,
        maxSavings,
        comparableCount: sorted.length,
      };
    })
    .sort((a, b) => b.comparableCount - a.comparableCount);

  return {
    product,
    allOffers: enriched,
    unitGroups,
    hasMixedUnits: unitGroups.length > 1,
    primaryGroup: unitGroups[0] ?? null,
  };
}

/**
 * Checks whether offer A is demonstrably cheaper than offer B.
 * Returns null if units are not equivalent (refuses invalid cross-unit comparisons).
 */
export function calculateUnitSafeSavings(
  cheaperOffer: Pick<ProductOffer, 'price' | 'unit'>,
  otherOffer: Pick<ProductOffer, 'price' | 'unit'>
): { comparable: boolean; savings: number; reason?: string } {
  if (!areUnitsComparable(cheaperOffer.unit, otherOffer.unit)) {
    return {
      comparable: false,
      savings: 0,
      reason: `Cannot compare ${cheaperOffer.unit} directly against ${otherOffer.unit}.`,
    };
  }
  const savings = Math.max(0, otherOffer.price - cheaperOffer.price);
  return { comparable: true, savings };
}
