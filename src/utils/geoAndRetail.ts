import type {
  AvailabilityStatus,
  CalabarZone,
  GeoCoordinates,
  Market,
  MeasurementUnit,
  Product,
  ProductOffer,
  Seller,
  SubscriptionTier,
} from '../types.ts';

export const CALABAR_ZONES: CalabarZone[] = [
  'Marian',
  'Watt Market',
  '8 Miles',
  'Ikot Ansa',
  'Calabar Municipal',
  'Calabar South',
];

export const CALABAR_ZONE_COORDS: Record<CalabarZone, GeoCoordinates> = {
  Marian: { lat: 4.9757, lng: 8.3417 },
  'Watt Market': { lat: 4.9517, lng: 8.322 },
  '8 Miles': { lat: 5.0528, lng: 8.3492 },
  'Ikot Ansa': { lat: 5.0124, lng: 8.3455 },
  'Calabar Municipal': { lat: 4.9794, lng: 8.3346 },
  'Calabar South': { lat: 4.9389, lng: 8.3264 },
};

export interface SubscriptionPlanSpec {
  tier: SubscriptionTier;
  monthlyPriceNgn: number;
  maxListings: number;
  sponsoredSlots: number;
  analyticsAccess: boolean;
  aiCatalogueLimit: string;
  badgeLabel: string;
  summary: string;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanSpec> = {
  FREE: {
    tier: 'FREE',
    monthlyPriceNgn: 0,
    maxListings: 25,
    sponsoredSlots: 0,
    analyticsAccess: false,
    aiCatalogueLimit: '5 photo scans / month',
    badgeLabel: 'Free Storefront',
    summary: 'Essential local discovery listing for neighbourhood shops and market stalls.',
  },
  STARTER: {
    tier: 'STARTER',
    monthlyPriceNgn: 8500,
    maxListings: 120,
    sponsoredSlots: 2,
    analyticsAccess: true,
    aiCatalogueLimit: '40 photo scans / month',
    badgeLabel: 'Starter Partner',
    summary: 'Growing minimarts and specialty stores with CSV import and demand trends.',
  },
  GROWTH: {
    tier: 'GROWTH',
    monthlyPriceNgn: 22000,
    maxListings: 500,
    sponsoredSlots: 6,
    analyticsAccess: true,
    aiCatalogueLimit: '200 photo scans / month',
    badgeLabel: 'Growth Retailer',
    summary: 'Supermarkets, cosmetics stores, and high-traffic retail hubs with priority placement.',
  },
  'BUSINESS PRO': {
    tier: 'BUSINESS PRO',
    monthlyPriceNgn: 45000,
    maxListings: 2500,
    sponsoredSlots: 15,
    analyticsAccess: true,
    aiCatalogueLimit: 'Unlimited AI photo scans',
    badgeLabel: 'Business Pro',
    summary: 'Multi-category flagship stores, verified pharmacies, and licensed retailers with full intelligence.',
  },
};

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Haversine distance between two Calabar GPS points in kilometres (rounded to 1 decimal).
 */
export function calculateDistanceKm(a: GeoCoordinates, b: GeoCoordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

export function resolveCalabarZone(areaOrName?: string): CalabarZone {
  const lower = (areaOrName || '').toLowerCase();
  if (lower.includes('8 mile') || lower.includes('eight mile') || lower.includes('tinapa')) {
    return '8 Miles';
  }
  if (lower.includes('ikot ansa') || lower.includes('parliamentary')) {
    return 'Ikot Ansa';
  }
  if (lower.includes('watt') || lower.includes('bedwell') || lower.includes('goldie')) {
    return 'Watt Market';
  }
  if (lower.includes('calabar south') || lower.includes('marina') || lower.includes('ekpo abasi') || lower.includes('anam')) {
    return 'Calabar South';
  }
  if (lower.includes('municipal') || lower.includes('etta agbor') || lower.includes('unical') || lower.includes('state housing')) {
    return 'Calabar Municipal';
  }
  return 'Marian';
}

export function getCoordinatesForArea(areaOrName?: string): GeoCoordinates {
  const zone = resolveCalabarZone(areaOrName);
  return CALABAR_ZONE_COORDS[zone];
}

export function getSellerCoordinates(seller: Seller, markets: Market[]): GeoCoordinates {
  if (seller.coordinates) return seller.coordinates;
  const market = markets.find((m) => m.id === seller.marketId);
  if (market?.coordinates) return market.coordinates;
  if (seller.zone) return CALABAR_ZONE_COORDS[seller.zone];
  return getCoordinatesForArea(market?.area || market?.name);
}

export function buildGoogleMapsDirectionsUrl(coords: GeoCoordinates, label?: string): string {
  const destination = `${coords.lat},${coords.lng}`;
  const params = new URLSearchParams({
    api: '1',
    destination,
  });
  if (label) {
    params.set('query_place_id', '');
    params.delete('query_place_id');
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function normalizeNigerianPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('234') && digits.length >= 13) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `234${digits.slice(1)}`;
  if (digits.length === 10) return `234${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, prefillMessage?: string): string {
  const normalized = normalizeNigerianPhone(phone);
  const base = `https://wa.me/${normalized}`;
  if (!prefillMessage?.trim()) return base;
  return `${base}?text=${encodeURIComponent(prefillMessage.trim())}`;
}

export function buildTelUrl(phone: string): string {
  const normalized = normalizeNigerianPhone(phone);
  return normalized ? `tel:+${normalized}` : 'tel:';
}

/**
 * Generates an equivalence key for spec-safe price comparison.
 * Products with different sizes, quantities, packaging, or units produce distinct keys.
 */
export function getOfferSpecKey(
  offer: Pick<ProductOffer, 'unit' | 'sizeLabel' | 'packagingLabel'>,
  product?: Pick<Product, 'brand' | 'size' | 'packaging' | 'variant'>
): string {
  const unit = offer.unit.trim().toLowerCase();
  const size = (offer.sizeLabel || product?.size || '').trim().toLowerCase();
  const packaging = (offer.packagingLabel || product?.packaging || '').trim().toLowerCase();
  const parts = [unit];
  if (size && !unit.includes(size)) parts.push(size);
  if (packaging && !unit.includes(packaging)) parts.push(packaging);
  return parts.join(' · ');
}

export function formatOfferSpecLabel(
  offer: Pick<ProductOffer, 'unit' | 'sizeLabel' | 'packagingLabel'>,
  product?: Pick<Product, 'size' | 'packaging'>
): string {
  const parts: string[] = [offer.unit];
  const size = (offer.sizeLabel || product?.size || '').trim();
  const packaging = (offer.packagingLabel || product?.packaging || '').trim();
  if (size && !offer.unit.toLowerCase().includes(size.toLowerCase())) {
    parts.push(size);
  }
  if (packaging && !offer.unit.toLowerCase().includes(packaging.toLowerCase())) {
    parts.push(packaging);
  }
  return parts.join(' • ');
}

export interface RegulatoryCheckResult {
  allowed: boolean;
  badge?: string;
  notice?: string;
  blockReason?: string;
}

/**
 * Enforces regulatory safeguards for pharmaceuticals and alcoholic beverages.
 * Never permits prescription-only sales; requires verified pharmacy or licensed alcohol status.
 */
export function validateRegulatoryCompliance(
  product: Pick<Product, 'regulatoryType' | 'requiresPrescription'>,
  seller?: Pick<Seller, 'pharmacyVerified' | 'alcoholLicensed' | 'businessType'>
): RegulatoryCheckResult {
  if (product.requiresPrescription) {
    return {
      allowed: false,
      blockReason:
        'Prescription-only medications cannot be listed or sold through MARKETMATE AI. Only approved over-the-counter (OTC) healthcare items from verified pharmacies are permitted.',
    };
  }
  if (product.regulatoryType === 'otc_pharmacy') {
    if (seller && !seller.pharmacyVerified) {
      return {
        allowed: false,
        blockReason:
          'Pharmaceutical and OTC healthcare products can only be listed by verified pharmacies.',
      };
    }
    return {
      allowed: true,
      badge: 'Verified Pharmacy • OTC Only',
      notice:
        'Over-the-counter healthcare listing only. MARKETMATE AI does not provide medical diagnoses or sell prescription-only drugs. Consult a licensed pharmacist in-store.',
    };
  }
  if (product.regulatoryType === 'licensed_alcohol') {
    if (seller && !seller.alcoholLicensed) {
      return {
        allowed: false,
        blockReason:
          'Alcoholic beverages can only be listed by appropriately licensed wine and beverage businesses.',
      };
    }
    return {
      allowed: true,
      badge: '18+ Licensed Retailer',
      notice:
        'Alcoholic beverage offered by a licensed retailer. In-store age verification (18+) applies at purchase.',
    };
  }
  return { allowed: true };
}

export interface CsvImportRow {
  name: string;
  brand: string;
  categoryId: string;
  size: string;
  packaging: string;
  unit: MeasurementUnit;
  price: number;
  stockQuantity: number;
  availability: AvailabilityStatus;
  description: string;
}

const VALID_UNITS = new Set<string>([
  'kg', 'mudu', 'paint bucket', 'basket', 'heap', 'bunch', 'piece',
  '5kg bag', '50kg bag', 'litre', 'bottle', 'crate', 'pack', 'tuber',
  '250ml bottle', '400ml bottle', '500ml bottle', '750ml bottle',
  '70g pack', '40-pack carton', 'carton', 'box', 'strip', 'tube', 'jar', 'unit',
]);

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function mapCategoryHint(raw: string, fallbackCategoryId: string): string {
  const lower = raw.toLowerCase().trim();
  if (!lower) return fallbackCategoryId;
  if (lower.startsWith('cat-')) return lower;
  if (lower.includes('grocer') || lower.includes('food')) return 'cat-groceries';
  if (lower.includes('supermarket')) return 'cat-supermarket';
  if (lower.includes('skincare') || lower.includes('beauty')) return 'cat-skincare';
  if (lower.includes('cosmetic') || lower.includes('personal')) return 'cat-cosmetics';
  if (lower.includes('pharma') || lower.includes('health')) return 'cat-pharmacy';
  if (lower.includes('wine') || lower.includes('beverag') || lower.includes('drink')) return 'cat-wine-beverages';
  if (lower.includes('baby') || lower.includes('infant')) return 'cat-baby';
  if (lower.includes('household')) return 'cat-household';
  if (lower.includes('electron') || lower.includes('accessor') || lower.includes('phone')) return 'cat-electronics';
  if (lower.includes('fashion') || lower.includes('cloth')) return 'cat-fashion';
  if (lower.includes('clean') || lower.includes('detergent')) return 'cat-cleaning';
  return fallbackCategoryId;
}

/**
 * Parses CSV or pasted spreadsheet rows for Business Owner bulk product import.
 * Expected columns (header optional): name,brand,category,size,unit,price,stock,availability,description
 */
export function parseCsvProductImport(
  csvText: string,
  fallbackCategoryId: string = 'cat-supermarket'
): { rows: CsvImportRow[]; errors: string[] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ['Paste CSV rows or upload a .csv file first.'] };
  }

  const firstCells = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCells.includes('name') ||
    firstCells.includes('product') ||
    firstCells.includes('price');

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const rows: CsvImportRow[] = [];
  const errors: string[] = [];

  dataLines.forEach((line, idx) => {
    const rowNumber = idx + (hasHeader ? 2 : 1);
    const cells = splitCsvLine(line);
    const name = (cells[0] || '').trim();
    const brand = (cells[1] || '').trim();
    const categoryRaw = (cells[2] || '').trim();
    const size = (cells[3] || '').trim();
    const unitRaw = (cells[4] || 'unit').trim().toLowerCase();
    const priceRaw = (cells[5] || '').replace(/[₦,\s]/g, '');
    const stockRaw = (cells[6] || '15').replace(/[^\d]/g, '');
    const availRaw = (cells[7] || 'In stock').trim().toLowerCase();
    const description = (cells[8] || '').trim();

    if (!name || name.length < 2) {
      errors.push(`Row ${rowNumber}: Product name is required.`);
      return;
    }

    const price = Number(priceRaw);
    if (!Number.isFinite(price) || price <= 0) {
      errors.push(`Row ${rowNumber} (${name}): Valid Naira price is required.`);
      return;
    }

    const stockQuantity = Math.max(0, Number(stockRaw) || 0);
    const unit: MeasurementUnit = VALID_UNITS.has(unitRaw)
      ? (unitRaw as MeasurementUnit)
      : 'unit';

    const availability: AvailabilityStatus = availRaw.includes('out')
      ? 'Out of stock'
      : availRaw.includes('limit') || availRaw.includes('low')
        ? 'Limited stock'
        : 'In stock';

    rows.push({
      name,
      brand,
      categoryId: mapCategoryHint(categoryRaw, fallbackCategoryId),
      size,
      packaging: unit,
      unit,
      price: Math.round(price),
      stockQuantity,
      availability,
      description:
        description ||
        `${brand ? `${brand} ` : ''}${name}${size ? ` (${size})` : ''} available in-store in Calabar.`,
    });
  });

  return { rows, errors };
}

export interface DuplicateProductGroup {
  id: string;
  normalizedKey: string;
  reason: string;
  products: Product[];
}

function normalizeForDuplicateCheck(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !['the', 'and', 'for', 'with', 'pack', 'bottle', 'fresh', 'calabar'].includes(t));
}

/**
 * Identifies likely duplicate product listings across the marketplace for Admin moderation.
 */
export function detectDuplicateProducts(products: Product[]): DuplicateProductGroup[] {
  const groups: DuplicateProductGroup[] = [];
  const visited = new Set<string>();

  for (let i = 0; i < products.length; i += 1) {
    const a = products[i];
    if (visited.has(a.id)) continue;
    const tokensA = new Set(normalizeForDuplicateCheck(`${a.brand || ''} ${a.name}`));
    if (tokensA.size === 0) continue;

    const cluster: Product[] = [a];
    for (let j = i + 1; j < products.length; j += 1) {
      const b = products[j];
      if (visited.has(b.id)) continue;
      if (a.categoryId !== b.categoryId) continue;

      const tokensB = new Set(normalizeForDuplicateCheck(`${b.brand || ''} ${b.name}`));
      if (tokensB.size === 0) continue;

      let overlap = 0;
      for (const tok of tokensA) {
        if (tokensB.has(tok)) overlap += 1;
      }
      const unionSize = new Set([...tokensA, ...tokensB]).size;
      const jaccard = unionSize > 0 ? overlap / unionSize : 0;

      const exactStem =
        a.name.trim().toLowerCase() === b.name.trim().toLowerCase() ||
        (Boolean(a.brand && b.brand) &&
          a.brand?.toLowerCase() === b.brand?.toLowerCase() &&
          overlap >= 2);

      if (exactStem || jaccard >= 0.65) {
        cluster.push(b);
      }
    }

    if (cluster.length >= 2) {
      cluster.forEach((p) => visited.add(p.id));
      groups.push({
        id: `dup-${cluster[0].id}`,
        normalizedKey: Array.from(tokensA).slice(0, 4).join(' '),
        reason: `Similar product title/brand within category (${cluster.length} listings)`,
        products: cluster,
      });
    }
  }

  return groups;
}
