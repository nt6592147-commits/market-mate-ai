import { MeasurementUnit, Order, OrderStatus, QuoteRequest, SellerAlert } from '../types';

/**
 * Normalizes Web Speech API transcripts for Nigerian market queries:
 * - Converts spoken "25 thousand naira" or "40k naira" into "₦25,000" / "₦40,000"
 * - Cleans extra whitespace so MarketMate Assistant parses budgets and items reliably.
 */
export function normalizeSpokenQuery(rawTranscript: string): string {
  let text = rawTranscript.replace(/\s+/g, ' ').trim();
  if (!text) return '';

  // Convert patterns like "25 thousand naira" or "25 thousand"
  text = text.replace(
    /\b(\d{1,3}(?:\.\d+)?)\s*thousand(?:\s*naira)?\b/gi,
    (_, numStr: string) => {
      const value = Math.round(parseFloat(numStr) * 1000);
      return `₦${value.toLocaleString('en-NG')}`;
    }
  );

  // Convert patterns like "25,000 naira" or "25000 naira"
  text = text.replace(
    /\b(\d{1,3}(?:,\d{3})+|\d{3,6})\s*naira\b/gi,
    (_, numStr: string) => {
      const numeric = Number(numStr.replace(/,/g, ''));
      if (!Number.isFinite(numeric)) return `${numStr} naira`;
      return `₦${numeric.toLocaleString('en-NG')}`;
    }
  );

  // Convert patterns like "naira 25,000" or "naira 25000"
  text = text.replace(
    /\bnaira\s*(\d{1,3}(?:,\d{3})+|\d{3,6})\b/gi,
    (_, numStr: string) => {
      const numeric = Number(numStr.replace(/,/g, ''));
      if (!Number.isFinite(numeric)) return `naira ${numStr}`;
      return `₦${numeric.toLocaleString('en-NG')}`;
    }
  );

  // Convert "25k" when preceded by budget-like context or standalone
  text = text.replace(/\b(\d{1,3})k\b/gi, (_, numStr: string) => {
    const value = Number(numStr) * 1000;
    return `₦${value.toLocaleString('en-NG')}`;
  });

  return text;
}

export interface QuoteValidationInput {
  productName: string;
  quantity: number;
  notes: string;
  targetBudget?: number;
}

export function validateQuoteRequest(input: QuoteValidationInput): string | null {
  if (!input.productName.trim()) {
    return 'Please specify the product or items you want a quote for.';
  }
  if (!Number.isFinite(input.quantity) || input.quantity < 1) {
    return 'Quantity must be at least 1.';
  }
  if (input.targetBudget !== undefined && (!Number.isFinite(input.targetBudget) || input.targetBudget < 100)) {
    return 'Target budget must be at least ₦100 when provided.';
  }
  if (input.notes.trim().length < 6) {
    return 'Please include a short note (at least 6 characters) describing your quote request.';
  }
  return null;
}

export function createOrderStatusAlert(params: {
  order: Order;
  sellerId: string;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  note: string;
  timestamp: string;
}): SellerAlert {
  const { order, sellerId, previousStatus, newStatus, note, timestamp } = params;
  return {
    id: `salert-ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sellerId,
    type: 'order_status',
    title: `Order ${order.orderNumber} changed to ${newStatus}`,
    message: note,
    createdAt: timestamp,
    acknowledged: false,
    customerName: order.customerName,
    orderId: order.id,
    orderNumber: order.orderNumber,
    previousStatus,
    newStatus,
    amount: order.total,
  };
}

export function createQuoteRequestAlert(quote: QuoteRequest): SellerAlert {
  const budgetSummary = quote.targetBudget
    ? ` Target budget: ₦${quote.targetBudget.toLocaleString('en-NG')}.`
    : '';
  return {
    id: `salert-qt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sellerId: quote.sellerId,
    type: 'quote_request',
    title: `New Quote Request ${quote.quoteNumber}`,
    message: `${quote.customerName} requested a quote for ${quote.quantity}× ${quote.productName} (${quote.unit}).${budgetSummary}`,
    createdAt: quote.createdAt,
    acknowledged: false,
    customerName: quote.customerName,
    quoteId: quote.id,
    quoteNumber: quote.quoteNumber,
    productName: quote.productName,
    quantity: quote.quantity,
    unit: quote.unit,
    amount: quote.targetBudget,
  };
}

export function getPendingSellerAlerts(
  alerts: SellerAlert[],
  activeSellerId: string
): SellerAlert[] {
  return alerts.filter(
    (a) =>
      !a.acknowledged &&
      (a.sellerId === activeSellerId || (activeSellerId === 'sel-ekanem' && a.sellerId === 'all'))
  );
}

export const DEMO_VOICE_SAMPLES = [
  'I have 25 thousand naira help me buy foodstuff for my family',
  'Where can I get affordable fresh fish in Calabar?',
  'Compare rice prices in Marian and Watt markets',
];

export const SIMULATED_QUOTE_TEMPLATES: Array<{
  customerName: string;
  customerPhone: string;
  customerArea: string;
  productName: string;
  quantity: number;
  unit: MeasurementUnit;
  targetBudget: number;
  notes: string;
}> = [
  {
    customerName: 'Dr. Ekaette Okon (Demo Customer)',
    customerPhone: '+234 806 555 0149',
    customerArea: 'State Housing Estate',
    productName: 'Long-Grain Local Parboiled Rice',
    quantity: 10,
    unit: 'mudu',
    targetBudget: 20000,
    notes: 'Need clean stone-free local rice for Saturday family gathering. Can pay on stall pickup or State Housing delivery.',
  },
  {
    customerName: 'Mr. Effiong Asuquo (Demo Customer)',
    customerPhone: '+234 809 555 0183',
    customerArea: 'Parliamentary Extension',
    productName: 'Pure Cross River Red Palm Oil',
    quantity: 12,
    unit: 'litre',
    targetBudget: 24500,
    notes: 'Looking for fresh unadulterated red palm oil in 4L kegs for restaurant kitchen restock this weekend.',
  },
];
