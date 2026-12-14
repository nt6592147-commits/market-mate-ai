import type {
  AssistantComparisonRow,
  AssistantMessage,
  AssistantProductCard,
  AssistantSuggestedItem,
  BusinessType,
  CalabarZone,
  GeoCoordinates,
  Market,
  Product,
  ProductOffer,
  RegulatoryType,
  Seller,
} from '../types.ts';
import { getSellerCoordinates, resolveCalabarZone } from './geoAndRetail.ts';

function formatRelativeTimeSafe(isoString: string, nowMs: number = Date.now()): string {
  const then = new Date(isoString).getTime();
  if (Number.isNaN(then)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((nowMs - then) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(isoString).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
  });
}

export interface CatalogOfferSnapshot {
  offerId: string;
  productId: string;
  productName: string;
  brand?: string;
  size?: string;
  packaging?: string;
  categoryId: string;
  regulatoryType?: RegulatoryType;
  sellerId: string;
  sellerName: string;
  businessType?: BusinessType;
  address?: string;
  phone?: string;
  whatsapp?: string;
  zone?: CalabarZone;
  coordinates?: GeoCoordinates;
  marketId: string;
  marketName: string;
  price: number;
  unit: ProductOffer['unit'];
  availability: ProductOffer['availability'];
  freshness: ProductOffer['freshness'];
  lastUpdated: string;
  sponsored?: boolean;
  image: string;
}

export interface GeminiAssistantRequestPayload {
  query: string;
  history: Array<{ sender: 'user' | 'assistant'; text: string }>;
  catalog: CatalogOfferSnapshot[];
  markets: Array<{ id: string; name: string; area: string; peakHours: string }>;
  lastShoppingList?: AssistantSuggestedItem[];
  lastBudget?: number;
}

export interface GeminiStructuredResponse {
  replyText: string;
  recommendedOfferIds?: string[];
  comparison?: {
    productQuery: string;
    offerIds: string[];
    unitNote: string;
  };
  multiComparisons?: Array<{
    productQuery: string;
    categoryLabel: string;
    offerIds: string[];
    unitNote: string;
  }>;
  shoppingList?: {
    title: string;
    budget: number;
    savingsNote?: string;
    items: Array<{
      offerId: string;
      quantity: number;
    }>;
  };
  followUpSuggestions?: string[];
}

/**
 * Builds a grounded catalog snapshot from live app state to send to `/api/assistant` and `/api/vision/identify-product`.
 */
export function buildCatalogSnapshot(
  products: Product[],
  offers: ProductOffer[],
  sellers: Seller[],
  markets: Market[]
): CatalogOfferSnapshot[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const sellerMap = new Map(sellers.map((s) => [s.id, s]));
  const marketMap = new Map(markets.map((m) => [m.id, m]));

  return offers
    .filter((o) => o.active)
    .map((o) => {
      const product = productMap.get(o.productId);
      const seller = sellerMap.get(o.sellerId);
      const market = marketMap.get(o.marketId);
      const zone = seller?.zone ?? market?.zone ?? resolveCalabarZone(market?.name);
      const coordinates = seller
        ? getSellerCoordinates(seller, markets)
        : market?.coordinates ?? { lat: 4.9757, lng: 8.3417 };
      return {
        offerId: o.id,
        productId: o.productId,
        productName: product?.name ?? 'Unknown Product',
        brand: product?.brand,
        size: o.sizeLabel || product?.size,
        packaging: o.packagingLabel || product?.packaging,
        categoryId: product?.categoryId ?? '',
        regulatoryType: product?.regulatoryType ?? 'standard',
        sellerId: o.sellerId,
        sellerName: seller?.businessName ?? 'Demo Seller',
        businessType: seller?.businessType ?? 'Retail Store',
        address: seller?.address || seller?.stallNumber || market?.area,
        phone: seller?.phone,
        whatsapp: seller?.whatsapp || seller?.phone,
        zone,
        coordinates,
        marketId: o.marketId,
        marketName: market?.name ?? 'Calabar Market',
        price: o.price,
        unit: o.unit,
        availability: o.availability,
        freshness: o.freshness,
        lastUpdated: o.lastUpdated,
        sponsored: o.sponsored,
        image: product?.image ?? '',
      };
    });
}

/**
 * Formats the system instruction and grounding context for Gemini across all 12 retail categories
 * and 6 Calabar areas (Marian, Watt Market, 8 Miles, Ikot Ansa, Calabar Municipal, Calabar South).
 */
export function buildGeminiPromptContext(payload: GeminiAssistantRequestPayload): {
  systemInstruction: string;
  userPrompt: string;
} {
  const systemInstruction = [
    'You are MARKETMATE AI, an AI-powered local retail product discovery and shopping intelligence assistant for Calabar, Cross River State, Nigeria.',
    'Tagline: "Find it. Compare it. Get it." Customers discover products online, compare prices across physical Calabar stores (supermarkets, minimarts, verified pharmacies, cosmetics stores, licensed wine & beverage stores, electronics stores, and market stalls), and visit stores in person.',
    'Currency is Nigerian Naira (₦). Areas covered: Marian, Watt Market, 8 Miles, Ikot Ansa, Calabar Municipal, and Calabar South.',
    'CRITICAL GROUNDING & COMPLIANCE RULES:',
    '1. ZERO HALLUCINATION: ONLY cite products, brands, businesses, locations, availability, and Naira prices that exist verbatim in CALABAR_CATALOG. NEVER invent prices, businesses, addresses, or offerIds.',
    '2. Every offerId returned in recommendedOfferIds, comparison.offerIds, multiComparisons[].offerIds, or shoppingList.items MUST exist verbatim in CALABAR_CATALOG.',
    '3. SPEC-SAFE COMPARISONS: Never compare products with different sizes, quantities, packaging, or units as identical (e.g., never compare 250ml vs 400ml, 70g pack vs 40-pack carton, or mudu vs 5kg bag). Explain unit/size equivalence clearly in unitNote.',
    '4. MULTI-ITEM QUERIES: When a customer asks for multiple items across different categories (e.g., Nivea body lotion, Indomie noodles, a cleaning product, and wine), populate multiComparisons with one comparison block per matched item AND include best offers in recommendedOfferIds.',
    '5. REGULATORY GUARDRAILS: Never provide medical diagnoses or recommend prescription-only drugs (OTC items from verified pharmacies only). Mention 18+ in-store verification for alcoholic wine listings from licensed retailers.',
    '6. BUDGET DISCIPLINE: When generating a shoppingList for a Naira budget, ensure sum(offer.price * quantity) <= budget using exact CALABAR_CATALOG prices and exclude Out of stock offers.',
    '7. HONESTY: If an item is not in CALABAR_CATALOG, clearly state that no current verified Calabar store listings match it and suggest close available items.',
    '8. STYLE: Keep replyText clear, practical, warm, concise (2-5 plain sentences), and free of markdown code fences.',
  ].join('\n');

  const compactCatalog = payload.catalog.map((c) => ({
    offerId: c.offerId,
    product: c.productName,
    brand: c.brand || '',
    size: c.size || '',
    category: c.categoryId,
    business: c.sellerName,
    businessType: c.businessType || 'Retail Store',
    area: c.zone || c.marketName,
    priceNGN: c.price,
    unit: c.unit,
    stock: c.availability,
    regulatory: c.regulatoryType || 'standard',
  }));

  const recentHistory = payload.history.slice(-6);

  const sections = [
    `CALABAR_AREAS_AND_HUBS:\n${JSON.stringify(payload.markets)}`,
    `CALABAR_CATALOG (${compactCatalog.length} active offers):\n${JSON.stringify(compactCatalog)}`,
  ];

  if (payload.lastShoppingList && payload.lastShoppingList.length > 0) {
    sections.push(
      `CURRENT_USER_SHOPPING_LIST (budget ₦${payload.lastBudget ?? 0}):\n${JSON.stringify(
        payload.lastShoppingList.map((i) => ({
          offerId: i.offerId,
          product: i.productName,
          unit: i.unit,
          unitPrice: i.unitPrice,
          quantity: i.quantity,
        }))
      )}`
    );
  }

  if (recentHistory.length > 0) {
    sections.push(`RECENT_CONVERSATION:\n${JSON.stringify(recentHistory)}`);
  }

  sections.push(`USER_REQUEST:\n${payload.query}`);

  return {
    systemInstruction,
    userPrompt: sections.join('\n\n'),
  };
}

function toComparisonRow(offer: CatalogOfferSnapshot): AssistantComparisonRow {
  return {
    offerId: offer.offerId,
    productId: offer.productId,
    productName: offer.productName,
    sellerId: offer.sellerId,
    sellerName: offer.sellerName,
    businessType: offer.businessType,
    marketName: offer.marketName,
    address: offer.address,
    phone: offer.phone,
    whatsapp: offer.whatsapp,
    coordinates: offer.coordinates,
    brand: offer.brand,
    size: offer.size,
    sponsored: offer.sponsored,
    price: offer.price,
    unit: offer.unit,
    lastUpdated: formatRelativeTimeSafe(offer.lastUpdated),
    freshness: offer.freshness,
    availability: offer.availability,
  };
}

function toProductCard(offer: CatalogOfferSnapshot): AssistantProductCard {
  return {
    offerId: offer.offerId,
    productId: offer.productId,
    productName: offer.productName,
    sellerId: offer.sellerId,
    sellerName: offer.sellerName,
    businessType: offer.businessType,
    marketName: offer.marketName,
    address: offer.address,
    phone: offer.phone,
    whatsapp: offer.whatsapp,
    coordinates: offer.coordinates,
    brand: offer.brand,
    size: offer.size,
    sponsored: offer.sponsored,
    regulatoryType: offer.regulatoryType,
    price: offer.price,
    unit: offer.unit,
    freshness: offer.freshness,
    availability: offer.availability,
    lastUpdated: formatRelativeTimeSafe(offer.lastUpdated),
    image: offer.image,
  };
}

/**
 * Hydrates Gemini's structured offerId references strictly against the verified catalog snapshot.
 * Guarantees zero hallucinated prices, businesses, locations, or negative budget math.
 */
export function hydrateGeminiResponse(
  raw: GeminiStructuredResponse,
  catalog: CatalogOfferSnapshot[]
): AssistantMessage {
  const offerMap = new Map(catalog.map((c) => [c.offerId, c]));
  const now = new Date().toISOString();
  const msgId = `msg-gemini-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Hydrate product cards (up to 8 for multi-category queries)
  let products: AssistantProductCard[] | undefined;
  if (Array.isArray(raw.recommendedOfferIds) && raw.recommendedOfferIds.length > 0) {
    const seen = new Set<string>();
    const hydrated: AssistantProductCard[] = [];
    for (const id of raw.recommendedOfferIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const offer = offerMap.get(id);
      if (!offer) continue;
      seen.add(id);
      hydrated.push(toProductCard(offer));
      if (hydrated.length >= 8) break;
    }
    if (hydrated.length > 0) {
      products = hydrated;
    }
  }

  // 2. Hydrate single comparison table
  let comparisons: AssistantMessage['comparisons'];
  if (raw.comparison && Array.isArray(raw.comparison.offerIds) && raw.comparison.offerIds.length > 0) {
    const seen = new Set<string>();
    const rows: AssistantComparisonRow[] = [];
    for (const id of raw.comparison.offerIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const offer = offerMap.get(id);
      if (!offer) continue;
      seen.add(id);
      rows.push(toComparisonRow(offer));
    }
    if (rows.length > 0) {
      rows.sort((a, b) => a.price - b.price);
      const unitsPresent = Array.from(new Set(rows.map((r) => r.unit)));
      comparisons = {
        productQuery: raw.comparison.productQuery?.trim() || rows[0].productName,
        rows,
        unitNote:
          raw.comparison.unitNote?.trim() ||
          (unitsPresent.length > 1
            ? `Multiple sizes/units listed (${unitsPresent.join(', ')}). Only compare prices that share the exact same unit and size.`
            : `All offers above match the same specification (${unitsPresent[0]}), so prices are directly comparable.`),
      };
    }
  }

  // 3. Hydrate multi-item comparison blocks (flagship multi-category retail queries)
  let multiComparisons: AssistantMessage['multiComparisons'];
  if (Array.isArray(raw.multiComparisons) && raw.multiComparisons.length > 0) {
    const hydratedGroups: NonNullable<AssistantMessage['multiComparisons']> = [];
    for (const group of raw.multiComparisons.slice(0, 6)) {
      if (!group || !Array.isArray(group.offerIds)) continue;
      const seen = new Set<string>();
      const rows: AssistantComparisonRow[] = [];
      for (const id of group.offerIds) {
        if (typeof id !== 'string' || seen.has(id)) continue;
        const offer = offerMap.get(id);
        if (!offer) continue;
        seen.add(id);
        rows.push(toComparisonRow(offer));
      }
      if (rows.length > 0) {
        rows.sort((a, b) => a.price - b.price);
        const unitsPresent = Array.from(new Set(rows.map((r) => r.unit)));
        hydratedGroups.push({
          productQuery: group.productQuery?.trim() || rows[0].productName,
          categoryLabel: group.categoryLabel?.trim() || 'Retail Comparison',
          rows,
          unitNote:
            group.unitNote?.trim() ||
            (unitsPresent.length > 1
              ? `Multiple specs listed (${unitsPresent.join(', ')}). Compare identical sizes only.`
              : `Direct store comparison for ${unitsPresent[0]}.`),
        });
      }
    }
    if (hydratedGroups.length > 0) {
      multiComparisons = hydratedGroups;
    }
  }

  // 4. Hydrate editable shopping list (enforce strict budget cap + deterministic Naira math)
  let shoppingList: AssistantMessage['shoppingList'];
  if (raw.shoppingList && Array.isArray(raw.shoppingList.items) && raw.shoppingList.items.length > 0) {
    const seen = new Set<string>();
    const budgetCap =
      Number.isFinite(raw.shoppingList.budget) && raw.shoppingList.budget > 0
        ? Math.round(raw.shoppingList.budget)
        : 0;

    const hydratedItems: AssistantSuggestedItem[] = [];
    let runningTotal = 0;

    for (const entry of raw.shoppingList.items) {
      if (!entry || typeof entry.offerId !== 'string' || seen.has(entry.offerId)) continue;
      const offer = offerMap.get(entry.offerId);
      if (!offer || offer.availability === 'Out of stock') continue;

      let qty = Math.max(1, Math.min(20, Math.floor(Number(entry.quantity) || 1)));
      if (budgetCap > 0) {
        while (qty > 0 && runningTotal + offer.price * qty > budgetCap) {
          qty -= 1;
        }
      }
      if (qty <= 0) continue;

      seen.add(entry.offerId);
      hydratedItems.push({
        offerId: offer.offerId,
        productId: offer.productId,
        productName: offer.productName,
        sellerName: offer.sellerName,
        marketName: offer.marketName,
        unit: offer.unit,
        unitPrice: offer.price,
        quantity: qty,
      });
      runningTotal += offer.price * qty;
    }

    if (hydratedItems.length > 0) {
      const effectiveBudget = budgetCap > 0 ? budgetCap : runningTotal;
      shoppingList = {
        title: raw.shoppingList.title?.trim() || 'MarketMate Calabar Shopping Plan',
        budget: effectiveBudget,
        items: hydratedItems,
        totalCost: runningTotal,
        remainingBudget: Math.max(0, effectiveBudget - runningTotal),
        savingsNote: raw.shoppingList.savingsNote?.trim() || undefined,
      };
    }
  }

  // Avoid visual duplication when Gemini echoes the exact same shoppingList items in recommendedOfferIds
  if (shoppingList && products) {
    const listOfferIds = new Set(shoppingList.items.map((i) => i.offerId));
    const uniqueExtras = products.filter((p) => !listOfferIds.has(p.offerId));
    products = uniqueExtras.length > 0 ? uniqueExtras : undefined;
  }

  const followUps = (Array.isArray(raw.followUpSuggestions) ? raw.followUpSuggestions : [])
    .filter((s): s is string => typeof s === 'string')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 4);

  return {
    id: msgId,
    sender: 'assistant',
    text:
      (typeof raw.replyText === 'string' && raw.replyText.trim()) ||
      'Here is what I found in our current Calabar business listings.',
    timestamp: now,
    products,
    comparisons,
    multiComparisons,
    shoppingList,
    followUpSuggestions:
      followUps.length > 0
        ? followUps
        : [
            'Compare Nivea 400ml lotion prices in Marian and Calabar Municipal',
            'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
            'I have ₦25,000. Help me plan a Calabar shopping list.',
          ],
    source: 'gemini',
  };
}
