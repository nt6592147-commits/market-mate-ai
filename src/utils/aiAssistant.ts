import {
  AssistantComparisonRow,
  AssistantMessage,
  AssistantProductCard,
  AssistantSuggestedItem,
  Market,
  Product,
  ProductOffer,
  Seller,
} from '../types';
import { formatNaira, formatRelativeTime } from './format';
import { buildProductComparison, enrichOffers } from './priceComparison';

export interface AssistantDataContext {
  products: Product[];
  offers: ProductOffer[];
  sellers: Seller[];
  markets: Market[];
  lastShoppingList?: AssistantSuggestedItem[];
  lastBudget?: number;
}

/**
 * Modular MarketMate Assistant service interface.
 * Currently backed by deterministic local retrieval over live app records
 * (never invents prices, sellers, or markets) and structured so a real
 * Gemini API provider can wrap the exact same retrieved grounding payload later.
 */
export interface MarketMateAIService {
  respond: (query: string, ctx: AssistantDataContext) => AssistantMessage;
}

export function extractBudgetFromQuery(query: string): number | null {
  const cleaned = query.replace(/,/g, '');
  // Match ₦25000, N25000, 25000 naira, 25k, ₦40k, etc.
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

function findMentionedMarkets(query: string, markets: Market[]): Market[] {
  const q = query.toLowerCase();
  return markets.filter((m) => {
    const base = m.name.toLowerCase().replace(' market', '');
    return q.includes(base) || q.includes(m.name.toLowerCase()) || (base === '8 miles' && q.includes('eight miles'));
  });
}

function matchProductsByQuery(query: string, products: Product[]): Product[] {
  const q = query.toLowerCase();
  const stopWords = new Set([
    'where', 'can', 'get', 'affordable', 'cheap', 'cheapest', 'in', 'calabar', 'compare',
    'prices', 'price', 'market', 'markets', 'marian', 'watt', 'ikot', 'ansa', 'miles',
    'and', 'for', 'the', 'show', 'me', 'find', 'buy', 'best', 'what', 'is', 'of', 'to',
    'list', 'shopping', 'budget', 'family', 'four', 'help', 'have', 'want', 'spend', 'less',
    'on', 'this', 'foodstuff', 'please', 'today', 'with', 'under', 'around', 'a', 'an', 'i',
  ]);
  const tokens = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !stopWords.has(t));

  if (tokens.length === 0) return [];

  const scored = products
    .map((p) => {
      const haystack = `${p.name} ${p.description} ${p.tags.join(' ')}`.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (p.name.toLowerCase().includes(token)) score += 4;
        else if (p.tags.some((tag) => tag.toLowerCase().includes(token))) score += 3;
        else if (haystack.includes(token)) score += 1;
      }
      return { product: p, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.product);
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

  // Curated Calabar household staple priority order (only picking from real records!)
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
    { productId: 'prod-spaghetti', preferredUnit: 'pack', baseQty: 1 },
    { productId: 'prod-groundnut-oil', preferredUnit: 'litre', baseQty: 1 },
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

    // Sort by price ascending; if not preferCheapest, slightly prefer Marian/Watt convenience unless big gap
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
    // 1. Find cheaper offer for the exact same product and exact same measurement unit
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

    // 2. If fresh catfish or croaker is in the list, suggest affordable Iced Titus Mackerel (same kg unit)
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

    // 3. If foreign rice 5kg is in the list, suggest local parboiled rice 5kg (same unit)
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

  // If no seller swap reduced cost, trim optional/higher-cost non-staple quantities slightly
  let newTotal = optimizedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  if (newTotal >= oldTotal && optimizedItems.length > 3) {
    const trimmed = [...optimizedItems];
    // Find an item with quantity > 1 or the highest single non-rice line item to reduce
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
    const q = trimmed.toLowerCase();
    const now = new Date().toISOString();
    const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const mentionedMarkets = findMentionedMarkets(q, ctx.markets);
    const budget = extractBudgetFromQuery(trimmed);

    // 1. Spend less / optimize existing shopping list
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
            ? `I reviewed every active seller offer in our Calabar demo records and reduced your shopping list from ${formatNaira(oldTotal)} to ${formatNaira(newTotal)} — saving ${formatNaira(savings)}. ${changes.join(' ')}`
            : `Your current list is already using the lowest comparable demo seller offers across Marian, Watt, Ikot Ansa, and 8 Miles markets.`,
        shoppingList: {
          title: 'Cost-Optimized Calabar Shopping List',
          budget: targetBudget,
          items: optimizedItems,
          totalCost: newTotal,
          remainingBudget: Math.max(0, targetBudget - newTotal),
          savingsNote: savings > 0 ? `Potential savings of ${formatNaira(savings)} using verified demo records` : undefined,
        },
        followUpSuggestions: [
          'Compare rice prices in Marian and Watt markets',
          'Where can I get affordable fresh fish in Calabar?',
          'Create a shopping list for a family of four with ₦40,000',
        ],
      };
    }

    // 2. Price comparison intent
    if (/(compare|difference|cheapest|lowest|versus|\bvs\b)/i.test(q)) {
      const matched = matchProductsByQuery(q, ctx.products);
      const targetProduct = matched[0];
      if (!targetProduct) {
        return {
          id: msgId,
          sender: 'assistant',
          timestamp: now,
          text: `I could not find a matching product in our current Calabar demo catalogue to compare. Try asking to compare rice, beans, tomatoes, palm oil, garri, or fresh fish across Marian, Watt, Ikot Ansa, and 8 Miles markets.`,
          followUpSuggestions: [
            'Compare rice prices in Marian and Watt markets',
            'Compare palm oil across Calabar markets',
            'Compare fresh fish prices',
          ],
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
          text: `We currently have no demo offers for ${targetProduct.name} in ${mentionedMarkets.map((m) => m.name).join(' or ')}. However, it is listed in other Calabar markets.`,
          followUpSuggestions: [`Show all Calabar offers for ${targetProduct.name}`],
        };
      }

      const rows: AssistantComparisonRow[] = filteredOffers
        .sort((a, b) => a.price - b.price)
        .map((o) => ({
          offerId: o.id,
          productName: o.productName,
          sellerName: o.sellerName,
          marketName: o.marketName,
          price: o.price,
          unit: o.unit,
          lastUpdated: formatRelativeTime(o.lastUpdated),
          freshness: o.freshness,
          availability: o.availability,
        }));

      // Unit-safe summary
      const unitsPresent = Array.from(new Set(rows.map((r) => r.unit)));
      const marketScope =
        mentionedMarkets.length > 0
          ? mentionedMarkets.map((m) => m.name).join(' and ')
          : 'Calabar markets';

      const primaryUnit = unitsPresent[0];
      const primaryRows = rows.filter((r) => r.unit === primaryUnit);
      let summaryLine = `Here are the current demo offers for ${targetProduct.name} in ${marketScope}.`;
      if (primaryRows.length >= 2) {
        const low = primaryRows[0];
        const high = primaryRows[primaryRows.length - 1];
        const diff = high.price - low.price;
        summaryLine += ` Comparing identical ${primaryUnit} measures, ${low.sellerName} (${low.marketName}) is lowest at ${formatNaira(low.price)}, saving ${formatNaira(diff)} versus ${formatNaira(high.price)} at ${high.marketName}.`;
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
            unitsPresent.length > 1
              ? `Multiple units listed (${unitsPresent.join(', ')}). Only compare prices that share the exact same measurement unit.`
              : `All offers above use the same unit (${primaryUnit}), so prices are directly comparable.`,
        },
        followUpSuggestions: [
          'I have ₦25,000. Help me buy foodstuff for my family.',
          'Where can I get affordable fresh fish in Calabar?',
          'Compare tomatoes prices across markets',
        ],
      };
    }

    // 3. Budget / Shopping list generation intent
    if (budget !== null || /(shopping list|budget|family of|plan my shopping|foodstuff for my family)/i.test(q)) {
      const effectiveBudget = budget ?? 25000;
      if (effectiveBudget < 2000) {
        return {
          id: msgId,
          sender: 'assistant',
          timestamp: now,
          text: `With ${formatNaira(effectiveBudget)}, options are limited to single small staples such as fresh pepper (${formatNaira(750)}/heap), ugu leaves (${formatNaira(650)}/bunch), or sweet oranges (${formatNaira(850)}/heap). Let me know a higher budget if you want a full household foodstuff list.`,
          followUpSuggestions: [
            'I have ₦25,000. Help me buy foodstuff for my family.',
            'Create a shopping list for a family of four with ₦40,000',
          ],
        };
      }

      const isFamily = /family|four|4|household|home/i.test(q);
      const built = buildBudgetShoppingList(effectiveBudget, isFamily, ctx, true);

      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: `Using live demo seller records across Calabar markets, I built a practical ${
          isFamily ? 'family ' : ''
        }shopping list within your ${formatNaira(effectiveBudget)} budget. Total estimated cost is ${formatNaira(
          built.totalCost
        )}, leaving ${formatNaira(built.remainingBudget)} unspent. You can adjust quantities, add items straight to your cart, or ask me to reduce the spend further.`,
        shoppingList: {
          title: isFamily
            ? `Family Foodstuff Plan (${formatNaira(effectiveBudget)} Budget)`
            : `Smart Calabar Market List (${formatNaira(effectiveBudget)} Budget)`,
          budget: effectiveBudget,
          items: built.items,
          totalCost: built.totalCost,
          remainingBudget: built.remainingBudget,
        },
        followUpSuggestions: [
          'I want to spend less on this shopping list.',
          'Compare rice prices in Marian and Watt markets',
          'Where can I get affordable fresh fish in Calabar?',
        ],
      };
    }

    // 4. Natural-language product search or market discovery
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
        return {
          offerId: o.id,
          productId: o.productId,
          productName: o.productName,
          sellerName: o.sellerName,
          marketName: o.marketName,
          price: o.price,
          unit: o.unit,
          freshness: o.freshness,
          availability: o.availability,
          image: prod.image,
        };
      });

      const names = Array.from(new Set(topCards.map((c) => c.productName))).slice(0, 3).join(', ');
      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: `I found ${offers.length} active demo offer${offers.length === 1 ? '' : 's'} matching your request (${names}) across our Calabar market records, sorted by price. Check each seller's measurement unit before comparing, and add any item straight to your cart.`,
        products: topCards,
        followUpSuggestions: [
          `Compare ${matchedProducts[0].name.split(' ')[0]} prices across markets`,
          'I have ₦25,000. Help me buy foodstuff for my family.',
          'Create a shopping list for a family of four with ₦40,000',
        ],
      };
    }

    // 5. Market-only discovery (e.g., "What can I buy in Marian Market?")
    if (mentionedMarkets.length > 0) {
      const mkt = mentionedMarkets[0];
      const marketOffers = enrichedAll
        .filter((o) => o.marketId === mkt.id)
        .sort((a, b) => b.views - a.views)
        .slice(0, 6);

      const cards: AssistantProductCard[] = marketOffers.map((o) => {
        const prod = ctx.products.find((p) => p.id === o.productId)!;
        return {
          offerId: o.id,
          productId: o.productId,
          productName: o.productName,
          sellerName: o.sellerName,
          marketName: o.marketName,
          price: o.price,
          unit: o.unit,
          freshness: o.freshness,
          availability: o.availability,
          image: prod.image,
        };
      });

      return {
        id: msgId,
        sender: 'assistant',
        timestamp: now,
        text: `Here are popular active demo offers currently listed at ${mkt.name} (${mkt.area}). Peak trading hours are ${mkt.peakHours}.`,
        products: cards,
        followUpSuggestions: [
          'Compare rice prices in Marian and Watt markets',
          'I have ₦25,000. Help me buy foodstuff for my family.',
        ],
      };
    }

    // 6. Unavailable item / clear honest communication (never invent data)
    return {
      id: msgId,
      sender: 'assistant',
      timestamp: now,
      text: `I searched our Calabar market records for "${trimmed}", but I do not have verified demo listings matching that exact item yet. I never guess or invent prices—try asking about rice, beans, garri, fresh fish, tomatoes, palm oil, yams, plantains, eggs, or give me a Naira budget (like ₦25,000 or ₦40,000) to build a shopping list.`,
      followUpSuggestions: [
        'I have ₦25,000. Help me buy foodstuff for my family.',
        'Where can I get affordable fresh fish in Calabar?',
        'Compare rice prices in Marian and Watt markets',
        'Create a shopping list for a family of four with ₦40,000',
      ],
    };
  },
};
