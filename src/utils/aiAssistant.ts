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
import { formatNaira, formatRelativeTime } from './format.ts';
import { buildProductComparison, enrichOffers } from './priceComparison.ts';
import type { EnrichedOffer } from './priceComparison.ts';

export interface AssistantDataContext {
  products: Product[];
  offers: ProductOffer[];
  sellers: Seller[];
  markets: Market[];
  lastShoppingList?: AssistantSuggestedItem[];
  lastBudget?: number;
}

export interface MarketMateAIService {
  respond: (query: string, ctx: AssistantDataContext) => AssistantMessage;
}

export function extractBudgetFromQuery(query: string): number | null {
  const cleaned = query.replace(/,/g, '');
  const kMatch = cleaned.match(/(?:₦|ngn|naira|n)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) {
    return Math.round(parseFloat(kMatch[1]) * 1000);
  }
  const numMatch = cleaned.match(/(?:₦|ngn|naira|budget(?:\s+of)?|with|have)\s*[:.]?\s*(\d{4,7})\b/i);
  if (numMatch) {
    return parseInt(numMatch[1], 10);
  }
  const bareNum = cleaned.match(/\b(\d{4,7})\b/);
  if (bareNum && /(budget|naira|spend|list|family|buy|foodstuff|₦)/i.test(query)) {
    return parseInt(bareNum[1], 10);
  }
  return null;
}

const TYPO_AND_SYNONYM_MAP: Record<string, string> = {
  nivia: 'nivea',
  nieva: 'nivea',
  lotoin: 'lotion',
  indomi: 'indomie',
  indome: 'indomie',
  noodle: 'noodles',
  harpik: 'harpic',
  detol: 'dettol',
  disinfectant: 'cleaning',
  detergent: 'cleaning',
  dishwasher: 'dishwashing',
  cleaner: 'cleaning',
  wines: 'wine',
  carlorossi: 'carlo rossi',
  paracetmol: 'paracetamol',
  pamper: 'pampers',
  diaper: 'diapers',
  powerbank: 'power bank',
  orimo: 'oraimo',
  catfsh: 'catfish',
  tomatos: 'tomatoes',
};

function normalizeQueryTypos(query: string): string {
  let normalized = query.toLowerCase();
  for (const [typo, canonical] of Object.entries(TYPO_AND_SYNONYM_MAP)) {
    const regex = new RegExp(`\\b${typo}\\b`, 'gi');
    normalized = normalized.replace(regex, canonical);
  }
  return normalized;
}

function findMentionedMarkets(query: string, markets: Market[]): Market[] {
  const q = query.toLowerCase();
  return markets.filter((m) => {
    const base = m.name.toLowerCase().replace(' market', '');
    const zone = (m.zone || '').toLowerCase();
    return (
      q.includes(base) ||
      q.includes(m.name.toLowerCase()) ||
      (zone.length > 0 && q.includes(zone)) ||
      (base === '8 miles' && q.includes('eight miles'))
    );
  });
}

const STOP_WORDS = new Set([
  'where', 'can', 'get', 'affordable', 'cheap', 'cheapest', 'in', 'calabar', 'compare',
  'prices', 'price', 'market', 'markets', 'marian', 'watt', 'ikot', 'ansa', 'miles',
  'municipal', 'south', 'and', 'for', 'the', 'show', 'me', 'find', 'buy', 'best', 'what',
  'is', 'of', 'to', 'list', 'shopping', 'budget', 'family', 'four', 'help', 'have', 'want',
  'spend', 'less', 'on', 'this', 'foodstuff', 'please', 'today', 'with', 'under', 'around',
  'a', 'an', 'i', 'need', 'businesses', 'business', 'stores', 'store', 'shops', 'shop',
  'them', 'their', 'they', 'are', 'bottle', 'product', 'products', 'item', 'items', 'near',
]);

function scoreProductsForText(text: string, products: Product[]): Array<{ product: Product; score: number }> {
  const q = normalizeQueryTypos(text);
  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));

  if (tokens.length === 0) return [];

  return products
    .filter((p) => !p.id.includes('dup-check'))
    .map((p) => {
      const nameLower = p.name.toLowerCase();
      const brandLower = (p.brand || '').toLowerCase();
      const tagsLower = p.tags.map((t) => t.toLowerCase());
      const haystack = `${nameLower} ${brandLower} ${p.description.toLowerCase()} ${tagsLower.join(' ')}`;
      let score = 0;
      for (const token of tokens) {
        if (brandLower && brandLower.includes(token)) score += 6;
        if (nameLower.includes(token)) score += 5;
        else if (tagsLower.some((tag) => tag.includes(token))) score += 3;
        else if (haystack.includes(token)) score += 1;
      }
      return { product: p, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
}

function matchProductsByQuery(query: string, products: Product[]): Product[] {
  return scoreProductsForText(query, products).map((s) => s.product);
}

function enrichedToProductCard(o: EnrichedOffer, product: Product): AssistantProductCard {
  return {
    offerId: o.id,
    productId: o.productId,
    productName: o.productName,
    sellerId: o.sellerId,
    sellerName: o.sellerName,
    businessType: o.businessType,
    marketName: o.marketName,
    address: o.sellerAddress,
    phone: o.sellerPhone,
    whatsapp: o.sellerWhatsapp,
    coordinates: o.sellerCoordinates,
    brand: o.brand,
    size: o.size,
    sponsored: o.sponsored,
    regulatoryType: o.regulatoryType,
    price: o.price,
    unit: o.unit,
    freshness: o.freshness,
    availability: o.availability,
    lastUpdated: formatRelativeTime(o.lastUpdated),
    image: product.image,
  };
}

function enrichedToComparisonRow(o: EnrichedOffer): AssistantComparisonRow {
  return {
    offerId: o.id,
    productId: o.productId,
    productName: o.productName,
    sellerId: o.sellerId,
    sellerName: o.sellerName,
    businessType: o.businessType,
    marketName: o.marketName,
    address: o.sellerAddress,
    phone: o.sellerPhone,
    whatsapp: o.sellerWhatsapp,
    coordinates: o.sellerCoordinates,
    brand: o.brand,
    size: o.size,
    sponsored: o.sponsored,
    price: o.price,
    unit: o.unit,
    lastUpdated: formatRelativeTime(o.lastUpdated),
    freshness: o.freshness,
    availability: o.availability,
  };
}

const CATEGORY_LABELS: Record<string, string> = {
  'cat-groceries': 'Groceries & Foodstuffs',
  'cat-supermarket': 'Supermarket Products',
  'cat-skincare': 'Skincare & Beauty',
  'cat-cosmetics': 'Cosmetics & Personal Care',
  'cat-pharmacy': 'Pharmaceuticals & OTC Healthcare',
  'cat-wine-beverages': 'Wine & Beverages',
  'cat-baby': 'Baby Products',
  'cat-household': 'Household Supplies',
  'cat-electronics': 'Electronics & Accessories',
  'cat-fashion': 'Fashion & Clothing',
  'cat-cleaning': 'Cleaning Products',
  'cat-other-retail': 'Other Retail Products',
};

/**
 * Splits a multi-item customer request (e.g., "I need Nivea body lotion, Indomie noodles,
 * a household cleaning product and a bottle of wine") into distinct item clauses and matches
 * real products from the Calabar retail catalog without fabricating anything.
 */
function extractMultiItemClauses(query: string, products: Product[]): Product[] {
  const cleaned = normalizeQueryTypos(query)
    .replace(/^(i need|i want to buy|looking for|find me|show me|get me|where can i buy|where can i find)\s+/i, '')
    .replace(/\.?\s*(show me|tell me|compare|where can i|in calabar).*$/i, '');

  const rawClauses = cleaned
    .split(/,|\band\b|&|\+|\n/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 3);

  if (rawClauses.length < 2) return [];

  const matchedProducts: Product[] = [];
  const seenIds = new Set<string>();

  for (const clause of rawClauses) {
    // Special handling for broad category phrases like "household cleaning product" or "bottle of wine"
    const scored = scoreProductsForText(clause, products);
    const top = scored.find((s) => !seenIds.has(s.product.id));
    if (top && top.score >= 3) {
      seenIds.add(top.product.id);
      matchedProducts.push(top.product);
    }
  }

  return matchedProducts.length >= 2 ? matchedProducts.slice(0, 6) : [];
}

function buildBudgetShoppingList(
  budget: number,
  isFamilyOfFour: boolean,
  ctx: AssistantDataContext,
  preferCheapest: boolean = false
): {
  items: AssistantSuggestedItem[];
  totalCost: number;
  remainingBudget: number;
} {
  const enriched = enrichOffers(ctx.offers, ctx.products, ctx.sellers, ctx.markets).filter(
    (o) => o.availability !== 'Out of stock'
  );

  const priorityProductIds: Array<{ productId: string; preferredUnit?: string; baseQty: number }> = [
    { productId: 'prod-rice-local', preferredUnit: 'mudu', baseQty: isFamilyOfFour && budget >= 30000 ? 4 : 2 },
    { productId: 'prod-yellow-garri', preferredUnit: 'paint bucket', baseQty: 1 },
    { productId: 'prod-honey-beans', preferredUnit: 'mudu', baseQty: isFamilyOfFour && budget >= 35000 ? 2 : 1 },
    { productId: 'prod-palm-oil', preferredUnit: 'litre', baseQty: budget >= 30000 ? 2 : 1 },
    { productId: 'prod-tomatoes', preferredUnit: 'paint bucket', baseQty: 1 },
    { productId: 'prod-titus-mackerel', preferredUnit: 'kg', baseQty: isFamilyOfFour && budget >= 32000 ? 2 : 1 },
    { productId: 'prod-onions', preferredUnit: 'heap', baseQty: 1 },
    { productId: 'prod-pepper', preferredUnit: 'heap', baseQty: 1 },
    { productId: 'prod-seasoning', preferredUnit: 'pack', baseQty: 1 },
    { productId: 'prod-crayfish', preferredUnit: 'mudu', baseQty: 1 },
    { productId: 'prod-afang-waterleaf', preferredUnit: 'bunch', baseQty: 1 },
    { productId: 'prod-yam', preferredUnit: 'tuber', baseQty: isFamilyOfFour && budget >= 35000 ? 2 : 1 },
    { productId: 'prod-eggs', preferredUnit: 'crate', baseQty: 1 },
    { productId: 'prod-plantain', preferredUnit: 'bunch', baseQty: 1 },
    { productId: 'prod-indomie-chicken', preferredUnit: '70g pack', baseQty: 3 },
    { productId: 'prod-morning-fresh-500ml', preferredUnit: '500ml bottle', baseQty: 1 },
  ];

  const items: AssistantSuggestedItem[] = [];
  let runningTotal = 0;

  for (const entry of priorityProductIds) {
    const candidates = enriched
      .filter((o) => o.productId === entry.productId)
      .filter((o) => (!entry.preferredUnit ? true : o.unit === entry.preferredUnit));

    const fallbackCandidates =
      candidates.length > 0 ? candidates : enriched.filter((o) => o.productId === entry.productId);

    if (fallbackCandidates.length === 0) continue;

    const sorted = [...fallbackCandidates].sort((a, b) => {
      if (preferCheapest) return a.price - b.price;
      return a.price - b.price;
    });

    const chosen = sorted[0];
    let qty = entry.baseQty;

    while (qty > 0 && runningTotal + chosen.price * qty > budget) {
      qty -= 1;
    }

    if (qty > 0) {
      items.push({
        offerId: chosen.id,
        productId: chosen.productId,
        productName: chosen.productName,
        sellerName: chosen.sellerName,
        marketName: chosen.marketName,
        unit: chosen.unit,
        unitPrice: chosen.price,
        quantity: qty,
      });
      runningTotal += chosen.price * qty;
    }
  }

  return {
    items,
    totalCost: runningTotal,
    remainingBudget: Math.max(0, budget - runningTotal),
  };
}

export function optimizeExistingList(
  currentItems: AssistantSuggestedItem[],
  budget: number,
  ctx: AssistantDataContext
): {
  optimizedItems: AssistantSuggestedItem[];
  oldTotal: number;
  newTotal: number;
  savings: number;
  changes: string[];
} {
  const enriched = enrichOffers(ctx.offers, ctx.products, ctx.sellers, ctx.markets).filter(
    (o) => o.availability !== 'Out of stock'
  );
  const oldTotal = currentItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const changes: string[] = [];

  const optimizedItems = currentItems.map((item) => {
    const sameUnitOffers = enriched
      .filter((o) => o.productId === item.productId && o.unit === item.unit)
      .sort((a, b) => a.price - b.price);

    if (sameUnitOffers.length > 0 && sameUnitOffers[0].price < item.unitPrice) {
      const best = sameUnitOffers[0];
      const diff = (item.unitPrice - best.price) * item.quantity;
      changes.push(
        `Switched ${item.productName} (${item.unit}) to ${best.sellerName} at ${best.marketName} — saves ${formatNaira(diff)}.`
      );
      return {
        ...item,
        offerId: best.id,
        sellerName: best.sellerName,
        marketName: best.marketName,
        unitPrice: best.price,
      };
    }

    if (
      (item.productId === 'prod-fresh-catfish' || item.productId === 'prod-fresh-croaker') &&
      item.unit === 'kg'
    ) {
      const titus = enriched
        .filter((o) => o.productId === 'prod-titus-mackerel' && o.unit === 'kg')
        .sort((a, b) => a.price - b.price)[0];
      if (titus && titus.price < item.unitPrice) {
        const diff = (item.unitPrice - titus.price) * item.quantity;
        changes.push(
          `Replaced ${item.productName} (kg) with ${titus.productName} (kg) at ${titus.marketName} — saves ${formatNaira(diff)}.`
        );
        return {
          ...item,
          offerId: titus.id,
          productId: titus.productId,
          productName: titus.productName,
          sellerName: titus.sellerName,
          marketName: titus.marketName,
          unitPrice: titus.price,
        };
      }
    }

    if (item.productId === 'prod-rice-foreign' && item.unit === '5kg bag') {
      const local5kg = enriched
        .filter((o) => o.productId === 'prod-rice-local' && o.unit === '5kg bag')
        .sort((a, b) => a.price - b.price)[0];
      if (local5kg && local5kg.price < item.unitPrice) {
        const diff = (item.unitPrice - local5kg.price) * item.quantity;
        changes.push(
          `Switched Foreign Rice (5kg bag) to Local Parboiled Rice (5kg bag) at ${local5kg.marketName} — saves ${formatNaira(diff)}.`
        );
        return {
          ...item,
          offerId: local5kg.id,
          productId: local5kg.productId,
          productName: local5kg.productName,
          sellerName: local5kg.sellerName,
          marketName: local5kg.marketName,
          unitPrice: local5kg.price,
        };
      }
    }

    return item;
  });

  let newTotal = optimizedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  if (newTotal >= oldTotal && optimizedItems.length > 3) {
    const trimmed = [...optimizedItems];
    const reducibleIndex = trimmed.findIndex((i) => i.quantity > 1);
    if (reducibleIndex !== -1) {
      const target = trimmed[reducibleIndex];
      trimmed[reducibleIndex] = { ...target, quantity: target.quantity - 1 };
      changes.push(
        `Adjusted ${target.productName} from ${target.quantity} to ${target.quantity - 1} ${target.unit} — saves ${formatNaira(target.unitPrice)}.`
      );
      newTotal = trimmed.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      return {
        optimizedItems: trimmed,
        oldTotal,
        newTotal,
        savings: Math.max(0, oldTotal - newTotal),
        changes,
      };
    } else {
      const removed = trimmed.pop()!;
      changes.push(
        `Removed optional item ${removed.productName} (${removed.unit}) — saves ${formatNaira(removed.unitPrice * removed.quantity)}.`
      );
      newTotal = trimmed.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      return {
        optimizedItems: trimmed,
        oldTotal,
        newTotal,
        savings: Math.max(0, oldTotal - newTotal),
        changes,
      };
    }
  }

  return {
    optimizedItems,
    oldTotal,
    newTotal,
    savings: Math.max(0, oldTotal - newTotal),
    changes,
  };
}

export const localMarketMateAI: MarketMateAIService = {
  respond(query: string, ctx: AssistantDataContext): AssistantMessage {
    const trimmed = query.trim();
    const q = normalizeQueryTypos(trimmed);
    const now = new Date().toISOString();
    const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const mentionedMarkets = findMentionedMarkets(q, ctx.markets);
    const budget = extractBudgetFromQuery(trimmed);

    // 0. Prescription medication safety guardrail
    if (/(prescription|antibiotic|amoxicillin|tramadol|diagnose|dosage for my)/i.test(q)) {
      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: 'MARKETMATE AI cannot provide medical diagnoses or list prescription-only medications. We only display approved over-the-counter (OTC) healthcare essentials from verified Calabar pharmacies such as Cross River Care Pharmacy on Marian Road—please consult a licensed pharmacist in-store.',
        followUpSuggestions: [
          'Show OTC healthcare items at verified Calabar pharmacies',
          'Where can I buy Vitamin C or Dettol in Marian?',
        ],
        source: 'local',
      };
    }

    // 1. Multi-item cross-category retail discovery & comparison (Flagship Scenario!)
    const multiItems = extractMultiItemClauses(trimmed, ctx.products);
    if (multiItems.length >= 2) {
      const multiComparisons: NonNullable<AssistantMessage['multiComparisons']> = [];
      const bestCards: AssistantProductCard[] = [];
      const summaryParts: string[] = [];

      for (const product of multiItems) {
        const comp = buildProductComparison(product, ctx.offers, ctx.sellers, ctx.markets);
        const primaryGroup = comp.primaryGroup;
        if (!primaryGroup || primaryGroup.offers.length === 0) continue;

        const filteredOffers =
          mentionedMarkets.length > 0
            ? primaryGroup.offers.filter((o) => mentionedMarkets.some((m) => m.id === o.marketId))
            : primaryGroup.offers;
        const activeOffers = filteredOffers.length > 0 ? filteredOffers : primaryGroup.offers;

        const rows = activeOffers.map(enrichedToComparisonRow);
        const lowest = activeOffers[0];
        const highest = activeOffers[activeOffers.length - 1];
        const savings = activeOffers.length >= 2 ? Math.max(0, highest.price - lowest.price) : 0;

        multiComparisons.push({
          productQuery: product.name,
          categoryLabel: CATEGORY_LABELS[product.categoryId] || 'Calabar Retail',
          rows,
          unitNote:
            savings > 0
              ? `Direct comparison for identical ${primaryGroup.specLabel}: lowest at ${lowest.sellerName} (${lowest.sellerZone}) for ${formatNaira(lowest.price)} — saves ${formatNaira(savings)} vs ${formatNaira(highest.price)}.`
              : `Comparing verified ${primaryGroup.specLabel} listings across Calabar businesses.`,
        });

        bestCards.push(enrichedToProductCard(lowest, product));
        summaryParts.push(
          `${product.name} (${primaryGroup.unit} from ${formatNaira(lowest.price)} at ${lowest.sellerName}, ${lowest.sellerZone})`
        );
      }

      if (multiComparisons.length >= 2) {
        const hasAlcohol = multiItems.some((p) => p.regulatoryType === 'licensed_alcohol');
        return {
          id: msgId,
          sender: 'assistant',
          timestamp: now,
          text: `I found verified Calabar retail listings across ${multiComparisons.length} categories matching your request: ${summaryParts.join('; ')}.${
            hasAlcohol ? ' Note: Alcoholic wine listings are offered strictly by licensed retailers (18+ in-store verification applies).' : ''
          } Compare equivalent sizes below, then call, WhatsApp, or open Google Maps directions to visit any business directly.`,
          multiComparisons,
          products: bestCards,
          followUpSuggestions: [
            'Compare Nivea 400ml lotion prices across Calabar stores',
            'Show me all businesses in Marian and Calabar Municipal',
            'I have ₦30,000. Plan a shopping list for my household.',
          ],
          source: 'local',
        };
      }
    }

    // 2. Spend less / optimize existing shopping list
    if (
      /(spend less|cheaper|reduce|cut cost|save more|lower|optimiz|optimis)/i.test(q) &&
      ctx.lastShoppingList &&
      ctx.lastShoppingList.length > 0
    ) {
      const targetBudget = ctx.lastBudget ?? ctx.lastShoppingList.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const { optimizedItems, oldTotal, newTotal, savings, changes } = optimizeExistingList(
        ctx.lastShoppingList,
        targetBudget,
        ctx
      );

      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text:
          savings > 0
            ? `I reviewed every active offer across Calabar businesses and reduced your shopping list from ${formatNaira(oldTotal)} to ${formatNaira(newTotal)} — saving ${formatNaira(savings)}. ${changes.join(' ')}`
            : `Your current list already uses the lowest comparable offers across Marian, Watt Market, Ikot Ansa, 8 Miles, Calabar Municipal, and Calabar South.`,
        shoppingList: {
          title: 'Cost-Optimized Calabar Shopping List',
          budget: targetBudget,
          items: optimizedItems,
          totalCost: newTotal,
          remainingBudget: Math.max(0, targetBudget - newTotal),
          savingsNote: savings > 0 ? `Potential savings of ${formatNaira(savings)} using verified Calabar listings` : undefined,
        },
        followUpSuggestions: [
          'Compare rice prices in Marian and Watt markets',
          'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
          'Create a shopping list for a family of four with ₦40,000',
        ],
        source: 'local',
      };
    }

    // 3. Single-product Price comparison intent
    if (/(compare|difference|cheapest|lowest|versus|\bvs\b)/i.test(q)) {
      const matched = matchProductsByQuery(q, ctx.products);
      const targetProduct = matched[0];
      if (!targetProduct) {
        return {
          id: msgId,
          sender: 'assistant',
          timestamp: now,
          text: `I could not find a matching product in our current Calabar catalogue to compare. Try asking to compare Nivea body lotion, Indomie noodles, Morning Fresh, Carlo Rossi wine, local rice, palm oil, or fresh fish across Calabar businesses.`,
          followUpSuggestions: [
            'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
            'Compare rice prices in Marian and Watt markets',
            'Compare Nivea body lotion prices in Calabar',
          ],
          source: 'local',
        };
      }

      const comparison = buildProductComparison(targetProduct, ctx.offers, ctx.sellers, ctx.markets);
      const filteredOffers =
        mentionedMarkets.length > 0
          ? comparison.allOffers.filter((o) => mentionedMarkets.some((m) => m.id === o.marketId))
          : comparison.allOffers;

      if (filteredOffers.length === 0) {
        return {
          id: msgId,
          sender: 'assistant',
          timestamp: now,
          text: `We currently have no active offers for ${targetProduct.name} in ${mentionedMarkets.map((m) => m.name).join(' or ')}. However, it is listed in other Calabar areas.`,
          followUpSuggestions: [`Show all Calabar offers for ${targetProduct.name}`],
          source: 'local',
        };
      }

      const rows: AssistantComparisonRow[] = filteredOffers
        .sort((a, b) => a.price - b.price)
        .map(enrichedToComparisonRow);

      const specLabelsPresent = Array.from(new Set(filteredOffers.map((o) => o.specLabel)));
      const marketScope =
        mentionedMarkets.length > 0
          ? mentionedMarkets.map((m) => m.name).join(' and ')
          : 'Calabar businesses';

      const primarySpec = comparison.primaryGroup?.specLabel || specLabelsPresent[0];
      const primaryRows = filteredOffers.filter((o) => o.specLabel === primarySpec).sort((a, b) => a.price - b.price);
      let summaryLine = `Here are the current listings for ${targetProduct.name} across ${marketScope}.`;
      if (primaryRows.length >= 2) {
        const low = primaryRows[0];
        const high = primaryRows[primaryRows.length - 1];
        const diff = high.price - low.price;
        summaryLine += ` Comparing identical ${primarySpec}, ${low.sellerName} (${low.sellerZone}) is lowest at ${formatNaira(low.price)}, saving ${formatNaira(diff)} versus ${formatNaira(high.price)} at ${high.sellerName}.`;
      }

      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: summaryLine,
        comparisons: {
          productQuery: targetProduct.name,
          rows,
          unitNote:
            specLabelsPresent.length > 1
              ? `Multiple sizes/units listed (${specLabelsPresent.join(' | ')}). Only compare prices that share the exact same size, unit, and packaging.`
              : `All offers above match the exact same specification (${primarySpec}), so prices are directly comparable.`,
        },
        followUpSuggestions: [
          'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
          'I have ₦25,000. Help me buy foodstuff for my family.',
          'Where can I get affordable fresh fish in Calabar?',
        ],
        source: 'local',
      };
    }

    // 4. Budget / Shopping list generation intent
    if (budget !== null || /(shopping list|budget|family of|plan my shopping|foodstuff for my family)/i.test(q)) {
      const effectiveBudget = budget ?? 25000;
      if (effectiveBudget < 2000) {
        return {
          id: msgId,
          sender: 'assistant',
          timestamp: now,
          text: `With ${formatNaira(effectiveBudget)}, options include single everyday items such as Indomie Chicken 70g packs (${formatNaira(330)}–${formatNaira(380)}), fresh pepper (${formatNaira(750)}/heap), or Emzor Paracetamol OTC box (${formatNaira(1550)} at Cross River Care Pharmacy). Share a higher budget to build a complete basket.`,
          followUpSuggestions: [
            'I have ₦25,000. Help me buy foodstuff for my family.',
            'Create a shopping list for a family of four with ₦40,000',
          ],
          source: 'local',
        };
      }

      const isFamily = /family|four|4|household|home/i.test(q);
      const built = buildBudgetShoppingList(effectiveBudget, isFamily, ctx, true);

      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: `Using live Calabar store and market records, I built a practical ${
          isFamily ? 'family ' : ''
        }shopping list within your ${formatNaira(effectiveBudget)} budget. Estimated total is ${formatNaira(
          built.totalCost
        )}, leaving ${formatNaira(built.remainingBudget)} unspent. You can adjust quantities, contact stores directly, or ask me to lower the spend further.`,
        shoppingList: {
          title: isFamily
            ? `Family Shopping Plan (${formatNaira(effectiveBudget)} Budget)`
            : `Smart Calabar Shopping List (${formatNaira(effectiveBudget)} Budget)`,
          budget: effectiveBudget,
          items: built.items,
          totalCost: built.totalCost,
          remainingBudget: built.remainingBudget,
        },
        followUpSuggestions: [
          'I want to spend less on this shopping list.',
          'Compare rice prices in Marian and Watt markets',
          'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
        ],
        source: 'local',
      };
    }

    // 5. Natural-language product search or retail discovery
    const matchedProducts = matchProductsByQuery(q, ctx.products);
    const enrichedAll = enrichOffers(ctx.offers, ctx.products, ctx.sellers, ctx.markets);

    if (matchedProducts.length > 0) {
      const matchedIds = new Set(matchedProducts.slice(0, 4).map((p) => p.id));
      let offers = enrichedAll.filter((o) => matchedIds.has(o.productId));
      if (mentionedMarkets.length > 0) {
        const marketIds = new Set(mentionedMarkets.map((m) => m.id));
        const inMarket = offers.filter((o) => marketIds.has(o.marketId));
        if (inMarket.length > 0) offers = inMarket;
      }

      offers.sort((a, b) => a.price - b.price);
      const topCards: AssistantProductCard[] = offers.slice(0, 6).map((o) => {
        const prod = ctx.products.find((p) => p.id === o.productId)!;
        return enrichedToProductCard(o, prod);
      });

      const names = Array.from(new Set(topCards.map((c) => c.productName))).slice(0, 3).join(', ');
      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: `I found ${offers.length} active listing${offers.length === 1 ? '' : 's'} matching your search (${names}) across Calabar businesses, sorted by price. Verify each store's size/unit, then call, WhatsApp, or open Google Maps directions to visit in person.`,
        products: topCards,
        followUpSuggestions: [
          `Compare ${matchedProducts[0].brand || matchedProducts[0].name.split(' ')[0]} prices across Calabar stores`,
          'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
          'I have ₦25,000. Help me buy foodstuff for my family.',
        ],
        source: 'local',
      };
    }

    // 6. Area / Market-only discovery
    if (mentionedMarkets.length > 0) {
      const mkt = mentionedMarkets[0];
      const marketOffers = enrichedAll
        .filter((o) => o.marketId === mkt.id)
        .sort((a, b) => b.views - a.views)
        .slice(0, 6);

      const cards: AssistantProductCard[] = marketOffers.map((o) => {
        const prod = ctx.products.find((p) => p.id === o.productId)!;
        return enrichedToProductCard(o, prod);
      });

      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: `Here are popular active listings currently stocked around ${mkt.name} (${mkt.area}). Operating hours: ${mkt.peakHours}.`,
        products: cards,
        followUpSuggestions: [
          'Compare rice prices in Marian and Watt markets',
          'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
        ],
        source: 'local',
      };
    }

    // 7. Honest unavailable fallback (never invent data)
    return {
      id: msgId,
      sender: 'assistant',
      timestamp: now,
      text: `I searched our Calabar business records for "${trimmed}", but there are no verified store listings matching that exact item yet. I never invent prices or stores—try asking about Nivea lotion, Indomie noodles, Morning Fresh, Harpic, Carlo Rossi wine, Oraimo power banks, Pampers diapers, OTC pharmacy items, rice, or fresh fish.`,
      followUpSuggestions: [
        'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.',
        'I have ₦25,000. Help me buy foodstuff for my family.',
        'Where can I get affordable fresh fish in Calabar?',
        'Compare rice prices in Marian and Watt markets',
      ],
      source: 'local',
    };
  },
};
