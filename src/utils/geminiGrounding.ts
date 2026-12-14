import type {
  AssistantComparisonRow,
  AssistantMessage,
  AssistantProductCard,
  AssistantSuggestedItem,
  Market,
  Product,
  ProductOffer,
  Seller,
} from '../types.ts';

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
  categoryId: string;
  sellerId: string;
  sellerName: string;
  marketId: string;
  marketName: string;
  price: number;
  unit: ProductOffer['unit'];
  availability: ProductOffer['availability'];
  freshness: ProductOffer['freshness'];
  lastUpdated: string;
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
 * Builds a compact, grounded catalog snapshot from live app state to send to `/api/assistant`.
 * Keeps payload lean while preserving every active offer, exact Naira price, and measurement unit.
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
      return {
        offerId: o.id,
        productId: o.productId,
        productName: product?.name ?? 'Unknown Product',
        categoryId: product?.categoryId ?? '',
        sellerId: o.sellerId,
        sellerName: seller?.businessName ?? 'Demo Seller',
        marketId: o.marketId,
        marketName: market?.name ?? 'Calabar Market',
        price: o.price,
        unit: o.unit,
        availability: o.availability,
        freshness: o.freshness,
        lastUpdated: o.lastUpdated,
        image: product?.image ?? '',
      };
    });
}

/**
 * Formats the system instruction and grounding context for Gemini.
 * Explicitly instructs Gemini to cite only real offerIds from the Calabar dataset
 * and never compare prices across incompatible measurement units.
 */
export function buildGeminiPromptContext(payload: GeminiAssistantRequestPayload): {
  systemInstruction: string;
  userPrompt: string;
} {
  const systemInstruction = [
    'You are MarketMate Assistant, a practical local market intelligence and grocery shopping companion for Calabar, Cross River State, Nigeria.',
    'Currency is Nigerian Naira (₦). Markets covered: Marian Market, Watt Market, Ikot Ansa Market, and 8 Miles Market.',
    'CRITICAL GROUNDING RULES:',
    '1. ONLY recommend products, sellers, markets, and prices present in the provided CALABAR_CATALOG JSON. NEVER invent prices, sellers, or offerIds.',
    '2. Every offerId you return in recommendedOfferIds, comparison.offerIds, or shoppingList.items MUST exist verbatim in CALABAR_CATALOG.',
    '3. UNIT-SAFE COMPARISONS: Never compare prices across different measurement units (e.g., do not compare a mudu to a 5kg bag or a heap to a paint bucket). Mention unit differences clearly in comparison.unitNote.',
    '4. BUDGET DISCIPLINE: When generating a shoppingList for a Naira budget, ensure sum(offer.price * quantity) <= budget using the exact prices in CALABAR_CATALOG, and exclude Out of stock offers.',
    '5. HONESTY: If the user asks for an item not in CALABAR_CATALOG, state honestly that there are no current Calabar demo listings for that item and suggest close available staples.',
    '6. STYLE: Keep replyText warm, concise (2-4 sentences), practical for Calabar shoppers, and free of markdown code fences.',
  ].join('\n');

  const compactCatalog = payload.catalog.map((c) => ({
    offerId: c.offerId,
    product: c.productName,
    seller: c.sellerName,
    market: c.marketName,
    priceNGN: c.price,
    unit: c.unit,
    stock: c.availability,
  }));

  const recentHistory = payload.history.slice(-6);

  const sections = [
    `MARKETS:\n${JSON.stringify(payload.markets)}`,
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

/**
 * Hydrates Gemini's structured offerId references strictly against the verified catalog snapshot.
 * Guarantees zero hallucinated prices, sellers, or negative budget math.
 */
export function hydrateGeminiResponse(
  raw: GeminiStructuredResponse,
  catalog: CatalogOfferSnapshot[]
): AssistantMessage {
  const offerMap = new Map(catalog.map((c) => [c.offerId, c]));
  const now = new Date().toISOString();
  const msgId = `msg-gemini-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Hydrate product cards
  let products: AssistantProductCard[] | undefined;
  if (Array.isArray(raw.recommendedOfferIds) && raw.recommendedOfferIds.length > 0) {
    const seen = new Set<string>();
    const hydrated: AssistantProductCard[] = [];
    for (const id of raw.recommendedOfferIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const offer = offerMap.get(id);
      if (!offer) continue;
      seen.add(id);
      hydrated.push({
        offerId: offer.offerId,
        productId: offer.productId,
        productName: offer.productName,
        sellerName: offer.sellerName,
        marketName: offer.marketName,
        price: offer.price,
        unit: offer.unit,
        freshness: offer.freshness,
        availability: offer.availability,
        image: offer.image,
      });
      if (hydrated.length >= 6) break;
    }
    if (hydrated.length > 0) {
      products = hydrated;
    }
  }

  // 2. Hydrate comparison table
  let comparisons: AssistantMessage['comparisons'];
  if (raw.comparison && Array.isArray(raw.comparison.offerIds) && raw.comparison.offerIds.length > 0) {
    const seen = new Set<string>();
    const rows: AssistantComparisonRow[] = [];
    for (const id of raw.comparison.offerIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const offer = offerMap.get(id);
      if (!offer) continue;
      seen.add(id);
      rows.push({
        offerId: offer.offerId,
        productName: offer.productName,
        sellerName: offer.sellerName,
        marketName: offer.marketName,
        price: offer.price,
        unit: offer.unit,
        lastUpdated: formatRelativeTimeSafe(offer.lastUpdated),
        freshness: offer.freshness,
        availability: offer.availability,
      });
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
            ? `Multiple units listed (${unitsPresent.join(', ')}). Only compare prices that share the exact same measurement unit.`
            : `All offers above use the same unit (${unitsPresent[0]}), so prices are directly comparable.`),
      };
    }
  }

  // 3. Hydrate editable shopping list (enforce strict budget cap + deterministic Naira math)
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
      'Here is what I found in our current Calabar market records.',
    timestamp: now,
    products,
    comparisons,
    shoppingList,
    followUpSuggestions:
      followUps.length > 0
        ? followUps
        : [
            'I want to spend less on this shopping list.',
            'Compare rice prices in Marian and Watt markets.',
            'Where can I get affordable fresh fish in Calabar?',
          ],
    source: 'gemini',
  };
}
