import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRICE_REPORTS,
  INITIAL_REVIEWS,
  MARKETS,
  PRODUCTS,
  PRODUCT_OFFERS,
  SELLERS,
} from '../data/seedData';
import { applyPromoCode, calculateDeliveryFee, formatNaira } from './format';
import { buildProductComparison, calculateUnitSafeSavings } from './priceComparison';
import { extractBudgetFromQuery, localMarketMateAI } from './aiAssistant';
import {
  createOrderStatusAlert,
  createQuoteRequestAlert,
  getPendingSellerAlerts,
  normalizeSpokenQuery,
  validateQuoteRequest,
} from './voiceAndAlerts';
import {
  buildCatalogSnapshot,
  buildGeminiPromptContext,
  hydrateGeminiResponse,
} from './geminiGrounding';
import {
  buildOfflineCacheSnapshot,
  formatCacheSize,
  mergeCachedMarketData,
} from './offlineCache';
import {
  buildUssdDialCode,
  createSimulatedPaymentReceipt,
  detectCardBrand,
  formatCardExpiry,
  formatCardNumber,
  generateVirtualAccount,
  TEST_SIMULATED_CARD,
  validateSimulatedCard,
} from './paymentSimulator';
import { INITIAL_QUOTE_REQUESTS, INITIAL_SHOPPING_LISTS } from '../data/seedData';
import {
  buildGoogleMapsDirectionsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  CALABAR_ZONE_COORDS,
  calculateDistanceKm,
  detectDuplicateProducts,
  parseCsvProductImport,
  resolveCalabarZone,
  SUBSCRIPTION_PLANS,
  validateRegulatoryCompliance,
} from './geoAndRetail';

test('seed dataset meets multi-category Calabar retail platform scale requirements', () => {
  assert.ok(PRODUCTS.length >= 50, `Expected >= 50 products, got ${PRODUCTS.length}`);
  assert.ok(SELLERS.length >= 20, `Expected >= 20 businesses, got ${SELLERS.length}`);
  assert.ok(MARKETS.length >= 6, `Expected >= 6 Calabar hubs, got ${MARKETS.length}`);
  assert.equal(CATEGORIES.length, 12, `Expected 12 retail categories, got ${CATEGORIES.length}`);
  assert.ok(PRODUCT_OFFERS.length >= 100, `Expected >= 100 offers, got ${PRODUCT_OFFERS.length}`);
  assert.ok(INITIAL_ORDERS.length >= 8, `Expected >= 8 orders, got ${INITIAL_ORDERS.length}`);
  assert.ok(INITIAL_REVIEWS.length >= 10, `Expected >= 10 reviews, got ${INITIAL_REVIEWS.length}`);
  assert.ok(INITIAL_PRICE_REPORTS.length >= 10, `Expected >= 10 price reports, got ${INITIAL_PRICE_REPORTS.length}`);
  assert.ok(INITIAL_NOTIFICATIONS.length >= 10, `Expected >= 10 notifications, got ${INITIAL_NOTIFICATIONS.length}`);
  assert.ok(INITIAL_QUOTE_REQUESTS.length >= 2, 'Expected initial Calabar demo quote requests');
});

test('Naira formatting, delivery fee, and promo code utilities', () => {
  assert.equal(formatNaira(25000), '₦25,000');
  assert.equal(calculateDeliveryFee('Market pickup', 'Marian / State Housing', 15000), 0);
  assert.equal(calculateDeliveryFee('Home delivery', 'Marian / State Housing', 15000), 1200);
  assert.equal(calculateDeliveryFee('Home delivery', 'Marian / State Housing', 50000), 800);

  const validPromo = applyPromoCode('calabar10', 20000);
  assert.equal(validPromo.valid, true);
  assert.equal(validPromo.discount, 2000);

  const invalidPromo = applyPromoCode('INVALID', 20000);
  assert.equal(invalidPromo.valid, false);
  assert.equal(invalidPromo.discount, 0);
});

test('price comparison never compares non-equivalent measurement units', () => {
  const rice = PRODUCTS.find((p) => p.id === 'prod-rice-local')!;
  const comp = buildProductComparison(rice, PRODUCT_OFFERS, SELLERS, MARKETS);

  assert.equal(comp.hasMixedUnits, true);
  const muduGroup = comp.unitGroups.find((g) => g.unit === 'mudu');
  assert.ok(muduGroup, 'Expected mudu unit group for local rice');
  assert.equal(muduGroup!.comparableCount, 4);
  assert.equal(muduGroup!.lowestOffer.price, 1950);
  assert.equal(muduGroup!.highestOffer.price, 2200);
  assert.equal(muduGroup!.maxSavings, 250);

  // Refuses cross-unit savings calculation (mudu vs 50kg bag)
  const crossCheck = calculateUnitSafeSavings(
    { price: 1950, unit: 'mudu' },
    { price: 72500, unit: '50kg bag' }
  );
  assert.equal(crossCheck.comparable, false);
  assert.equal(crossCheck.savings, 0);
});

test('MarketMate AI extracts Naira budgets and stays strictly within budget with real offers', () => {
  assert.equal(extractBudgetFromQuery('I have ₦25,000. Help me buy foodstuff for my family.'), 25000);
  assert.equal(extractBudgetFromQuery('Create a shopping list for a family of four with 40k'), 40000);

  const validOfferIds = new Set(PRODUCT_OFFERS.map((o) => o.id));
  const res = localMarketMateAI.respond('I have ₦25,000. Help me buy foodstuff for my family.', {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
  });

  assert.ok(res.shoppingList, 'Expected shopping list in assistant response');
  assert.ok(res.shoppingList!.items.length >= 5, 'Expected multi-item family list');
  assert.ok(res.shoppingList!.totalCost <= 25000, 'Total cost must stay within ₦25,000 budget');
  assert.equal(
    res.shoppingList!.totalCost + res.shoppingList!.remainingBudget,
    25000,
    'Total + remaining must equal budget'
  );
  for (const item of res.shoppingList!.items) {
    assert.ok(validOfferIds.has(item.offerId), `Offer ${item.offerId} must exist in local records`);
  }

  // Test spend-less optimization
  const optRes = localMarketMateAI.respond('I want to spend less on this shopping list.', {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
    lastShoppingList: res.shoppingList!.items,
    lastBudget: 25000,
  });
  assert.ok(optRes.shoppingList, 'Expected optimized list');
  assert.ok(
    optRes.shoppingList!.totalCost <= res.shoppingList!.totalCost,
    'Optimized list should not cost more than original'
  );
});

test('MarketMate AI compares Marian and Watt rice prices and refuses unavailable items honestly', () => {
  const cmpRes = localMarketMateAI.respond('Compare rice prices in Marian and Watt markets.', {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
  });
  assert.ok(cmpRes.comparisons, 'Expected comparison table in response');
  assert.ok(cmpRes.comparisons!.rows.length >= 2);
  assert.ok(
    cmpRes.comparisons!.rows.every(
      (r) => r.marketName === 'Marian Market' || r.marketName === 'Watt Market'
    )
  );

  const fishRes = localMarketMateAI.respond('Where can I get affordable fresh fish in Calabar?', {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
  });
  assert.ok(fishRes.products && fishRes.products.length > 0, 'Expected fresh fish product cards');

  const unknownRes = localMarketMateAI.respond('Where can I buy Japanese wagyu truffle caviar?', {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
  });
  assert.equal(unknownRes.products, undefined);
  assert.match(unknownRes.text, /never (?:guess or )?invent prices/i);
});

test('voice transcript normalization converts spoken Naira budgets for MarketMate AI', () => {
  const spoken1 = normalizeSpokenQuery('I have 25 thousand naira help me buy rice and tomatoes');
  assert.equal(spoken1, 'I have ₦25,000 help me buy rice and tomatoes');
  assert.equal(extractBudgetFromQuery(spoken1), 25000);

  const spoken2 = normalizeSpokenQuery('Plan foodstuff with 40000 naira for my family');
  assert.equal(spoken2, 'Plan foodstuff with ₦40,000 for my family');
  assert.equal(extractBudgetFromQuery(spoken2), 40000);

  const spoken3 = normalizeSpokenQuery('Build a 30k basket');
  assert.equal(spoken3, 'Build a ₦30,000 basket');
  assert.equal(extractBudgetFromQuery(spoken3), 30000);
});

test('quote validation and Seller Portal automated alert queue creation', () => {
  assert.ok(
    validateQuoteRequest({ productName: '', quantity: 5, notes: 'Need rice' }),
    'Empty product name should fail validation'
  );
  assert.ok(
    validateQuoteRequest({ productName: 'Local Rice', quantity: 0, notes: 'Need rice soon' }),
    'Zero quantity should fail validation'
  );
  assert.ok(
    validateQuoteRequest({ productName: 'Local Rice', quantity: 5, notes: 'Hi' }),
    'Short notes should fail validation'
  );
  assert.equal(
    validateQuoteRequest({
      productName: 'Local Rice',
      quantity: 10,
      targetBudget: 19500,
      notes: 'Need 10 mudus for Saturday event in Marian',
    }),
    null
  );

  const orderAlert = createOrderStatusAlert({
    order: INITIAL_ORDERS[0],
    sellerId: 'sel-ekanem',
    previousStatus: 'Order submitted',
    newStatus: 'Accepted',
    note: 'Seller accepted order.',
    timestamp: new Date().toISOString(),
  });
  assert.equal(orderAlert.type, 'order_status');
  assert.equal(orderAlert.previousStatus, 'Order submitted');
  assert.equal(orderAlert.newStatus, 'Accepted');
  assert.equal(orderAlert.acknowledged, false);

  const quoteAlert = createQuoteRequestAlert(INITIAL_QUOTE_REQUESTS[0]);
  assert.equal(quoteAlert.type, 'quote_request');
  assert.equal(quoteAlert.quoteNumber, INITIAL_QUOTE_REQUESTS[0].quoteNumber);
  assert.equal(quoteAlert.acknowledged, false);

  const pendingForEkanem = getPendingSellerAlerts(
    [orderAlert, { ...quoteAlert, acknowledged: true }, quoteAlert],
    'sel-ekanem'
  );
  assert.equal(pendingForEkanem.length, 2);
});

test('Gemini grounding filters invalid offerIds and strictly enforces Naira budgets', () => {
  const catalog = buildCatalogSnapshot(PRODUCTS, PRODUCT_OFFERS, SELLERS, MARKETS);
  assert.ok(catalog.length >= 50, 'Expected full active Calabar offer snapshot');

  const promptCtx = buildGeminiPromptContext({
    query: 'Plan an Afang soup basket under ₦15,000',
    history: [],
    catalog,
    markets: MARKETS.map((m) => ({ id: m.id, name: m.name, area: m.area, peakHours: m.peakHours })),
  });
  assert.match(promptCtx.systemInstruction, /SPEC-SAFE COMPARISONS/i);
  assert.match(promptCtx.userPrompt, /CALABAR_CATALOG/);

  const validRice = catalog.find((c) => c.productId === 'prod-rice-local' && c.unit === 'mudu')!;
  const validGarri = catalog.find((c) => c.productId === 'prod-yellow-garri')!;
  const validFish = catalog.find((c) => c.productId === 'prod-fresh-catfish')!;

  const hydrated = hydrateGeminiResponse(
    {
      replyText: 'Here is a verified Calabar basket within your budget.',
      recommendedOfferIds: [validRice.offerId, validFish.offerId, 'fake-hallucinated-offer-id'],
      shoppingList: {
        title: 'Calabar Family Plan (₦10,000 Budget)',
        budget: 10000,
        items: [
          { offerId: 'non-existent-offer', quantity: 2 },
          { offerId: validRice.offerId, quantity: 3 },
          { offerId: validGarri.offerId, quantity: 5 }, // Should be capped down to fit ₦10,000
        ],
      },
      followUpSuggestions: ['Spend less on this list'],
    },
    catalog
  );

  assert.equal(hydrated.source, 'gemini');
  assert.equal(hydrated.products?.length, 1, 'Hallucinated and duplicate offerIds must be filtered');
  assert.equal(hydrated.products?.[0].offerId, validFish.offerId);
  assert.ok(hydrated.shoppingList, 'Expected hydrated shopping list');
  assert.ok(
    hydrated.shoppingList!.totalCost <= 10000,
    `Hydrated total ₦${hydrated.shoppingList!.totalCost} must never exceed ₦10,000 budget`
  );
  assert.equal(
    hydrated.shoppingList!.totalCost + hydrated.shoppingList!.remainingBudget,
    10000
  );
  assert.ok(
    hydrated.shoppingList!.items.every((i) => i.offerId !== 'non-existent-offer'),
    'Invalid offerIds must never enter hydrated shoppingList'
  );
});

test('IndexedDB offline cache snapshot builder and safe merge preserve Calabar prices and shopping lists', () => {
  const customList = {
    id: 'list-offline-calabar',
    name: 'Offline Marian Market Run',
    budget: 22000,
    items: [],
    updatedAt: new Date().toISOString(),
  };

  const snapshot = buildOfflineCacheSnapshot({
    markets: MARKETS,
    categories: CATEGORIES,
    sellers: SELLERS,
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    shoppingLists: [...INITIAL_SHOPPING_LISTS, customList],
  });

  assert.equal(snapshot.meta.marketCount, MARKETS.length);
  assert.equal(snapshot.meta.offerCount, PRODUCT_OFFERS.length);
  assert.equal(snapshot.meta.shoppingListCount, INITIAL_SHOPPING_LISTS.length + 1);
  assert.ok(snapshot.meta.estimatedBytes > 1000, 'Expected non-trivial byte size estimate');
  assert.match(formatCacheSize(snapshot.meta.estimatedBytes), /KB|MB/);
  assert.equal(formatCacheSize(512), '512 B');

  const merged = mergeCachedMarketData(
    {
      markets: MARKETS,
      categories: CATEGORIES,
      sellers: SELLERS,
      products: PRODUCTS,
      offers: PRODUCT_OFFERS,
      shoppingLists: INITIAL_SHOPPING_LISTS,
    },
    snapshot
  );
  assert.ok(
    merged.shoppingLists.some((l) => l.id === 'list-offline-calabar'),
    'Merged state must include cached offline shopping list'
  );

  // Empty cached arrays must never wipe out existing defaults
  const safeFallback = mergeCachedMarketData(merged, { offers: [], shoppingLists: [] });
  assert.equal(safeFallback.offers.length, PRODUCT_OFFERS.length);
  assert.equal(safeFallback.shoppingLists.length, INITIAL_SHOPPING_LISTS.length + 1);
});

test('simulated payment engine validates cards, formats USSD/transfer details, and emits confirmed receipts', () => {
  assert.equal(formatCardNumber('5399421888104242'), '5399 4218 8810 4242');
  assert.equal(formatCardExpiry('0828'), '08/28');
  assert.equal(detectCardBrand('4111111111111111'), 'Visa');
  assert.equal(detectCardBrand('5399421888104242'), 'Mastercard');
  assert.equal(detectCardBrand('5061091234567890'), 'Verve');

  assert.equal(validateSimulatedCard(TEST_SIMULATED_CARD), null);
  assert.ok(validateSimulatedCard({ ...TEST_SIMULATED_CARD, cardNumber: '1234' }));
  assert.ok(validateSimulatedCard({ ...TEST_SIMULATED_CARD, expiry: '15/28' }));
  assert.ok(validateSimulatedCard({ ...TEST_SIMULATED_CARD, cvv: '1' }));

  const acct = generateVirtualAccount('ekaette@example.com-15000');
  assert.equal(acct.bankName, 'Wema Bank');
  assert.match(acct.accountNumber, /^78\d{8}$/);

  const ussd = buildUssdDialCode('gtb', 14500);
  assert.match(ussd, /^\*737\*50\*14500\*\d{3}#$/);

  const cardReceipt = createSimulatedPaymentReceipt({
    channel: 'card',
    amount: 18500,
    cardNumber: TEST_SIMULATED_CARD.cardNumber,
  });
  assert.equal(cardReceipt.status, 'Payment Confirmed');
  assert.match(cardReceipt.reference, /^MM-PAY-2026-/);
  assert.match(cardReceipt.authorizationCode, /^AUTH_CAL_/);
  assert.equal(cardReceipt.maskedDetail, 'Mastercard •••• 4242');
  assert.ok(!cardReceipt.maskedDetail.includes('5399'), 'Receipt must never expose full card digits');

  const podReceipt = createSimulatedPaymentReceipt({
    channel: 'pod',
    amount: 12000,
  });
  assert.equal(podReceipt.status, 'Pay on Delivery Reserved');
});

test('Vercel serverless API handlers enforce HTTP methods, health response, and input validation', async () => {
  const { default: healthHandler } = await import('../../api/assistant/health.ts');
  const { default: assistantHandler } = await import('../../api/assistant/index.ts');

  const createMockRes = () => {
    const headers: Record<string, string> = {};
    let statusCode = 200;
    let body: unknown;
    const res = {
      setHeader(name: string, value: string) {
        headers[name] = value;
      },
      status(code: number) {
        statusCode = code;
        return res;
      },
      json(payload: unknown) {
        body = payload;
      },
      getSnapshot() {
        return { headers, statusCode, body };
      },
    };
    return res;
  };

  // GET /api/assistant/health
  const healthRes = createMockRes();
  healthHandler({ method: 'GET' }, healthRes);
  const healthSnap = healthRes.getSnapshot();
  assert.equal(healthSnap.statusCode, 200);
  assert.equal(healthSnap.headers['Cache-Control'], 'no-store');
  assert.equal(typeof (healthSnap.body as { geminiConfigured?: unknown }).geminiConfigured, 'boolean');
  assert.equal(typeof (healthSnap.body as { model?: unknown }).model, 'string');

  // POST rejected on health endpoint
  const badHealthRes = createMockRes();
  healthHandler({ method: 'POST' }, badHealthRes);
  assert.equal(badHealthRes.getSnapshot().statusCode, 405);

  // GET rejected on assistant endpoint
  const badMethodRes = createMockRes();
  await assistantHandler({ method: 'GET' }, badMethodRes);
  assert.equal(badMethodRes.getSnapshot().statusCode, 405);

  // Empty query rejected with 400
  const emptyQueryRes = createMockRes();
  await assistantHandler({ method: 'POST', body: { query: '   ', catalog: [] } }, emptyQueryRes);
  assert.equal(emptyQueryRes.getSnapshot().statusCode, 400);
  assert.equal((emptyQueryRes.getSnapshot().body as { code?: string }).code, 'INVALID_QUERY');

  // Empty catalog rejected with 400
  const emptyCatalogRes = createMockRes();
  await assistantHandler(
    { method: 'POST', body: { query: 'Compare rice prices in Marian Market', catalog: [] } },
    emptyCatalogRes
  );
  assert.equal(emptyCatalogRes.getSnapshot().statusCode, 400);
  assert.equal((emptyCatalogRes.getSnapshot().body as { code?: string }).code, 'EMPTY_CATALOG');
});

test('geo utilities calculate Calabar distances and generate safe Maps, WhatsApp, and tel links', () => {
  const marian = CALABAR_ZONE_COORDS.Marian;
  const eightMiles = CALABAR_ZONE_COORDS['8 Miles'];
  const distKm = calculateDistanceKm(marian, eightMiles);
  assert.ok(distKm > 4 && distKm < 15, `Expected realistic Marian-to-8 Miles distance, got ${distKm}`);
  assert.equal(calculateDistanceKm(marian, marian), 0);

  assert.equal(resolveCalabarZone('Ndidem Usang Iso Road, Marian'), 'Marian');
  assert.equal(resolveCalabarZone('Watt Market Ring Road'), 'Watt Market');
  assert.equal(resolveCalabarZone('8 Miles Junction'), '8 Miles');

  const mapsUrl = buildGoogleMapsDirectionsUrl(marian, 'Marian Plaza Supermarket');
  assert.match(mapsUrl, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  const waUrl = buildWhatsAppUrl('+234 803 111 2222', 'Hello store');
  assert.match(waUrl, /^https:\/\/wa\.me\/2348031112222\?text=/);
  const telUrl = buildTelUrl('+234 803 111 2222');
  assert.equal(telUrl, 'tel:+2348031112222');
  assert.equal(Object.keys(SUBSCRIPTION_PLANS).length, 4);
});

test('spec-safe comparison keeps 400ml and 250ml Nivea body lotion strictly separate', () => {
  const nivea = PRODUCTS.find((p) => p.id === 'prod-nivea-lotion-400ml')!;
  assert.ok(nivea, 'Expected Nivea body lotion in multi-category Calabar catalogue');
  const comp = buildProductComparison(nivea, PRODUCT_OFFERS, SELLERS, MARKETS);
  assert.equal(comp.hasMixedUnits, true);
  assert.ok(comp.unitGroups.length >= 2, 'Expected separate spec groups for 400ml and 250ml');
  const group400 = comp.unitGroups.find((g) => g.unit === '400ml bottle');
  const group250 = comp.unitGroups.find((g) => g.unit === '250ml bottle');
  assert.ok(group400 && group400.comparableCount >= 3, 'Expected >= 3 comparable 400ml offers');
  assert.ok(group250 && group250.comparableCount >= 1, 'Expected separate 250ml offer group');
});

test('regulatory guardrails enforce prescription ban, OTC pharmacy verification, and 18+ alcohol licensing', () => {
  const supermarket = SELLERS.find((s) => s.id === 'sel-marian-supermarket')!;
  const pharmacy = SELLERS.find((s) => s.id === 'sel-care-pharmacy')!;
  const cosmetics = SELLERS.find((s) => s.id === 'sel-glow-cosmetics')!;
  const wineCellar = SELLERS.find((s) => s.id === 'sel-marina-cellars')!;

  const rxCheck = validateRegulatoryCompliance(
    { regulatoryType: 'otc_pharmacy', requiresPrescription: true },
    pharmacy
  );
  assert.equal(rxCheck.allowed, false);

  const nonPharmOtc = validateRegulatoryCompliance({ regulatoryType: 'otc_pharmacy' }, cosmetics);
  assert.equal(nonPharmOtc.allowed, false);

  const verifiedPharmOtc = validateRegulatoryCompliance(
    { regulatoryType: 'otc_pharmacy' },
    pharmacy
  );
  assert.equal(verifiedPharmOtc.allowed, true);

  const unlicensedAlcohol = validateRegulatoryCompliance(
    { regulatoryType: 'licensed_alcohol' },
    cosmetics
  );
  assert.equal(unlicensedAlcohol.allowed, false);

  const licensedAlcohol = validateRegulatoryCompliance(
    { regulatoryType: 'licensed_alcohol' },
    wineCellar
  );
  assert.equal(licensedAlcohol.allowed, true);

  assert.equal(
    validateRegulatoryCompliance({ regulatoryType: 'standard' }, supermarket).allowed,
    true
  );
});

test('CSV bulk product import parser and Admin duplicate detection work cleanly', () => {
  const csv = `name,brand,category,size,unit,price,stock,availability,description
Nivea Soft Cream,Nivea,Skincare & Personal Care,200ml,jar,3600,18,In stock,Light moisturizing cream
Bad Row Missing Price,,Supermarket Essentials,100g,unit,abc,5,In stock,Invalid`;
  const parsed = parseCsvProductImport(csv);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].name, 'Nivea Soft Cream');
  assert.equal(parsed.rows[0].price, 3600);
  assert.equal(parsed.errors.length, 1);

  const duplicates = detectDuplicateProducts(PRODUCTS);
  assert.ok(duplicates.length >= 1, 'Expected seeded duplicate candidate to be detected');
  assert.ok(
    duplicates.some((g) => g.products.some((d) => d.id === 'prod-nivea-lotion-dup-check')),
    'Expected prod-nivea-lotion-dup-check to be flagged as duplicate'
  );
});

test('flagship 4-item Calabar retail scenario matches Nivea, Indomie, cleaning, and wine with zero hallucinations', () => {
  const validOfferIds = new Set(PRODUCT_OFFERS.filter((o) => o.active).map((o) => o.id));
  const query =
    'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.';
  const res = localMarketMateAI.respond(query, {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
  });

  assert.ok(res.multiComparisons && res.multiComparisons.length === 4, `Expected 4 multiComparison blocks, got ${res.multiComparisons?.length}`);
  for (const cmp of res.multiComparisons!) {
    assert.ok(cmp.rows.length >= 2, `Expected >= 2 comparable Calabar stores for ${cmp.productQuery}`);
    for (const row of cmp.rows) {
      assert.ok(validOfferIds.has(row.offerId), `Offer ${row.offerId} must exist in real catalog`);
    }
  }

  // Prescription drug query must be safely refused
  const rxRes = localMarketMateAI.respond('Where can I buy prescription antibiotics amoxicillin in Calabar?', {
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    sellers: SELLERS,
    markets: MARKETS,
  });
  assert.match(rxRes.text, /prescription/i);
  assert.equal(rxRes.products, undefined);
});

test('Vercel Vision API handlers enforce POST-only and validate image payloads', async () => {
  const { default: extractHandler } = await import('../../api/vision/extract-product.ts');
  const { default: identifyHandler } = await import('../../api/vision/identify-product.ts');

  const createMockRes = () => {
    const headers: Record<string, string> = {};
    let statusCode = 200;
    let body: unknown;
    const res = {
      setHeader(name: string, value: string) {
        headers[name] = value;
      },
      status(code: number) {
        statusCode = code;
        return res;
      },
      json(payload: unknown) {
        body = payload;
      },
      getSnapshot() {
        return { headers, statusCode, body };
      },
    };
    return res;
  };

  const getExtract = createMockRes();
  await extractHandler({ method: 'GET' }, getExtract);
  assert.equal(getExtract.getSnapshot().statusCode, 405);

  const badMime = createMockRes();
  await extractHandler(
    { method: 'POST', body: { imageBase64: 'AAAA', mimeType: 'application/pdf' } },
    badMime
  );
  assert.equal(badMime.getSnapshot().statusCode, 400);

  const getIdentify = createMockRes();
  await identifyHandler({ method: 'GET' }, getIdentify);
  assert.equal(getIdentify.getSnapshot().statusCode, 405);

  const missingCatalog = createMockRes();
  await identifyHandler(
    { method: 'POST', body: { imageBase64: 'AAAA', mimeType: 'image/jpeg', catalog: [] } },
    missingCatalog
  );
  assert.equal(missingCatalog.getSnapshot().statusCode, 400);
});






