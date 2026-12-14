import type {
  BusinessType,
  CalabarZone,
  GeoCoordinates,
  Market,
  MeasurementUnit,
  Product,
  ProductOffer,
  RegulatoryType,
  Seller,
} from '../types.ts';
import { areUnitsComparable } from './format.ts';
import { formatOfferSpecLabel, getOfferSpecKey, getSellerCoordinates, resolveCalabarZone } from './geoAndRetail.ts';

export interface EnrichedOffer extends ProductOffer {
  productName: string;
  brand?: string;
  size?: string;
  packaging?: string;
  regulatoryType?: RegulatoryType;
  specKey: string;
  specLabel: string;
  sellerName: string;
  businessType: BusinessType;
  sellerRating: number;
  sellerVerification: Seller['verificationStatus'];
  sellerAddress: string;
  sellerPhone: string;
  sellerWhatsapp: string;
  sellerCoordinates: GeoCoordinates;
  sellerZone: CalabarZone;
  pharmacyVerified?: boolean;
  alcoholLicensed?: boolean;
  marketName: string;
}

export interface UnitComparisonGroup {
  unit: MeasurementUnit;
  specKey: string;
  specLabel: string;
  offers: EnrichedOffer[];
  lowestOffer: EnrichedOffer;
  highestOffer: EnrichedOffer;
  maxSavings: number; // Only non-zero when >= 2 offers share this exact unit + size + packaging spec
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
      const sellerZone = seller?.zone ?? market?.zone ?? resolveCalabarZone(market?.name);
      const sellerCoordinates = seller
        ? getSellerCoordinates(seller, markets)
        : market?.coordinates ?? { lat: 4.9757, lng: 8.3417 };
      return {
        ...offer,
        productName: product?.name ?? 'Unknown Product',
        brand: product?.brand,
        size: offer.sizeLabel || product?.size,
        packaging: offer.packagingLabel || product?.packaging,
        regulatoryType: product?.regulatoryType ?? 'standard',
        specKey: getOfferSpecKey(offer, product),
        specLabel: formatOfferSpecLabel(offer, product),
        sellerName: seller?.businessName ?? 'Demo Seller',
        businessType: seller?.businessType ?? 'Retail Store',
        sellerRating: seller?.rating ?? 4.5,
        sellerVerification: seller?.verificationStatus ?? 'Unverified Demo',
        sellerAddress: seller?.address || seller?.stallNumber || market?.area || 'Calabar',
        sellerPhone: seller?.phone ?? '',
        sellerWhatsapp: seller?.whatsapp || seller?.phone || '',
        sellerCoordinates,
        sellerZone,
        pharmacyVerified: seller?.pharmacyVerified,
        alcoholLicensed: seller?.alcoholLicensed,
        marketName: market?.name ?? 'Calabar Market',
      };
    });
}

/**
 * Compares all active offers for a product strictly grouped by equivalent measurement unit,
 * size, and packaging specifications. Never calculates savings or declares a "lowest price"
 * across non-comparable specs (e.g., 250ml vs 400ml, 70g pack vs 40-pack carton, mudu vs 5kg bag).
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

  const grouped = new Map<string, EnrichedOffer[]>();
  for (const offer of enriched) {
    const existing = grouped.get(offer.specKey) ?? [];
    existing.push(offer);
    grouped.set(offer.specKey, existing);
  }

  const unitGroups: UnitComparisonGroup[] = Array.from(grouped.entries())
    .map(([specKey, groupOffers]) => {
      const sorted = [...groupOffers].sort((a, b) => a.price - b.price);
      const lowestOffer = sorted[0];
      const highestOffer = sorted[sorted.length - 1];
      const maxSavings =
        sorted.length >= 2 &&
        areUnitsComparable(lowestOffer.unit, highestOffer.unit) &&
        lowestOffer.specKey === highestOffer.specKey
          ? Math.max(0, highestOffer.price - lowestOffer.price)
          : 0;
      return {
        unit: lowestOffer.unit,
        specKey,
        specLabel: lowestOffer.specLabel,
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
 * Refuses invalid cross-unit or cross-size comparisons.
 */
export function calculateUnitSafeSavings(
  cheaperOffer: Pick<ProductOffer, 'price' | 'unit' | 'sizeLabel' | 'packagingLabel'>,
  otherOffer: Pick<ProductOffer, 'price' | 'unit' | 'sizeLabel' | 'packagingLabel'>
): { comparable: boolean; savings: number; reason?: string } {
  if (!areUnitsComparable(cheaperOffer.unit, otherOffer.unit)) {
    return {
      comparable: false,
      savings: 0,
      reason: `Cannot compare ${cheaperOffer.unit} directly against ${otherOffer.unit}.`,
    };
  }
  const specA = getOfferSpecKey(cheaperOffer);
  const specB = getOfferSpecKey(otherOffer);
  if (specA !== specB) {
    return {
      comparable: false,
      savings: 0,
      reason: `Cannot compare different product specifications (${specA} vs ${specB}).`,
    };
  }
  const savings = Math.max(0, otherOffer.price - cheaperOffer.price);
  return { comparable: true, savings };
}
