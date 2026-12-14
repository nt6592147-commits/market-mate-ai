import { ThinkingLevel, Type } from '@google/genai';
import {
  classifyGeminiError,
  FAST_FALLBACK_GEMINI_MODEL,
  getGeminiClient,
  getGeminiModel,
} from './assistantService.ts';
import type { ServiceResult } from './assistantService.ts';
import type { CatalogOfferSnapshot } from '../src/utils/geminiGrounding.ts';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

// ~4MB binary image ~= 5.4MB base64 text
const MAX_BASE64_CHARS = 5_600_000;

interface VisionImageValidation {
  ok: true;
  base64Data: string;
  mimeType: string;
}

interface VisionImageValidationError {
  ok: false;
  result: ServiceResult;
}

export function validateVisionImageInput(
  rawImageBase64: unknown,
  rawMimeType: unknown
): VisionImageValidation | VisionImageValidationError {
  const mimeType = typeof rawMimeType === 'string' ? rawMimeType.trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      result: {
        statusCode: 400,
        body: {
          code: 'INVALID_MIME_TYPE',
          error: 'Upload a JPEG, PNG, or WebP product photo.',
        },
      },
    };
  }

  let base64Data = typeof rawImageBase64 === 'string' ? rawImageBase64.trim() : '';
  if (base64Data.startsWith('data:')) {
    const commaIdx = base64Data.indexOf(',');
    base64Data = commaIdx >= 0 ? base64Data.slice(commaIdx + 1).trim() : '';
  }

  if (!base64Data || base64Data.length < 32) {
    return {
      ok: false,
      result: {
        statusCode: 400,
        body: {
          code: 'EMPTY_IMAGE',
          error: 'Product image data is missing or invalid.',
        },
      },
    };
  }

  if (base64Data.length > MAX_BASE64_CHARS) {
    return {
      ok: false,
      result: {
        statusCode: 413,
        body: {
          code: 'IMAGE_TOO_LARGE',
          error: 'Product image exceeds the 4MB limit. Please choose a smaller image.',
        },
      },
    };
  }

  return {
    ok: true,
    base64Data,
    mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
  };
}

const EXTRACT_PRODUCT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    brand: { type: Type.STRING, description: 'Detected brand name or empty string if unbranded.' },
    productName: { type: Type.STRING, description: 'Clear retail product title.' },
    categoryId: {
      type: Type.STRING,
      description:
        'Must be one of: cat-groceries, cat-supermarket, cat-skincare, cat-cosmetics, cat-pharmacy, cat-wine-beverages, cat-baby, cat-household, cat-electronics, cat-fashion, cat-cleaning, cat-other-retail.',
    },
    size: { type: Type.STRING, description: 'Visible size/volume/weight e.g. 400ml, 70g, 750ml, 500ml.' },
    packaging: { type: Type.STRING, description: 'Packaging format e.g. Bottle, Pack, Carton, Box, Tube.' },
    unit: {
      type: Type.STRING,
      description:
        'Best matching measurement unit e.g. 400ml bottle, 500ml bottle, 750ml bottle, 70g pack, pack, bottle, box, unit, kg.',
    },
    description: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence retail product description suitable for a Calabar storefront.',
    },
    confidenceNote: {
      type: Type.STRING,
      description: 'Short note advising the business owner to double-check extracted text and enter their exact price & stock.',
    },
  },
  required: ['brand', 'productName', 'categoryId', 'size', 'packaging', 'unit', 'description', 'confidenceNote'],
};

const IDENTIFY_PRODUCT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    detectedName: { type: Type.STRING, description: 'Product visible in the photo.' },
    detectedBrand: { type: Type.STRING, description: 'Brand visible in the photo or empty string.' },
    detectedCategory: { type: Type.STRING, description: 'Retail category name.' },
    summary: {
      type: Type.STRING,
      description:
        '2-3 sentences explaining what was recognized and whether verified Calabar store listings exist in CALABAR_CATALOG. Never invent prices or stores.',
    },
    matchedOfferIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Up to 6 exact offerId strings from CALABAR_CATALOG that genuinely match the photographed item. Return empty array if no real catalog match exists.',
    },
  },
  required: ['detectedName', 'detectedBrand', 'detectedCategory', 'summary', 'matchedOfferIds'],
};

async function callVisionWithFallback(
  ai: NonNullable<ReturnType<typeof getGeminiClient>>,
  primaryModel: string,
  mimeType: string,
  base64Data: string,
  promptText: string,
  responseSchema: Record<string, unknown>
): Promise<{ text: string; modelUsed: string }> {
  const modelsToTry =
    primaryModel === FAST_FALLBACK_GEMINI_MODEL
      ? [primaryModel]
      : [primaryModel, FAST_FALLBACK_GEMINI_MODEL];
  let lastError: unknown;
  for (let i = 0; i < modelsToTry.length; i += 1) {
    const candidateModel = modelsToTry[i];
    const timeoutMs = i === 0 && modelsToTry.length > 1 ? 8500 : 18000;
    try {
      const response = await new Promise<{ text?: string }>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`${candidateModel} timed out after ${timeoutMs}ms`)),
          timeoutMs
        );
        ai.models
          .generateContent({
            model: candidateModel,
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType, data: base64Data } },
                  { text: promptText },
                ],
              },
            ],
            config: {
              responseMimeType: 'application/json',
              responseSchema,
              ...(candidateModel === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
            },
          })
          .then(
            (res) => {
              clearTimeout(timer);
              resolve(res);
            },
            (err) => {
              clearTimeout(timer);
              reject(err);
            }
          );
      });
      const text = response.text?.trim() || '';
      if (!text) throw new Error('Gemini Vision returned an empty response payload.');
      return { text, modelUsed: candidateModel };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

/**
 * Seller Portal: AI-assisted product catalogue creation from an uploaded product photo.
 * Extracts structured brand/name/category/size/description; seller always confirms and sets price/stock manually.
 */
export async function processVisionExtractProduct(rawBody: unknown): Promise<ServiceResult> {
  const body =
    typeof rawBody === 'string'
      ? (() => {
          try {
            return JSON.parse(rawBody) as Record<string, unknown>;
          } catch {
            return null;
          }
        })()
      : (rawBody as Record<string, unknown> | null);

  if (!body || typeof body !== 'object') {
    return { statusCode: 400, body: { code: 'INVALID_JSON', error: 'Request body must be valid JSON.' } };
  }

  const validation = validateVisionImageInput(body.imageBase64, body.mimeType);
  if (!validation.ok) return validation.result;

  const ai = getGeminiClient();
  if (!ai) {
    return {
      statusCode: 503,
      body: {
        code: 'API_KEY_MISSING',
        error: 'Gemini Vision requires GEMINI_API_KEY configured on the server.',
      },
    };
  }

  const model = getGeminiModel();
  try {
    const { text, modelUsed } = await callVisionWithFallback(
      ai,
      model,
      validation.mimeType,
      validation.base64Data,
      [
        'Inspect this retail product photo for a local business owner in Calabar, Nigeria listing an item on MARKETMATE AI.',
        'Extract the visible brand, product name, best matching categoryId from the 12 categories (cat-groceries, cat-supermarket, cat-skincare, cat-cosmetics, cat-pharmacy, cat-wine-beverages, cat-baby, cat-household, cat-electronics, cat-fashion, cat-cleaning, cat-other-retail), size/volume, packaging, unit, and a clean 1-2 sentence description.',
        'Do NOT guess a price. Remind the seller in confidenceNote to confirm the details and enter their own Naira price and availability.',
      ].join('\n'),
      EXTRACT_PRODUCT_SCHEMA
    );
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const extracted = JSON.parse(cleaned) as Record<string, unknown>;

    return {
      statusCode: 200,
      body: {
        extracted,
        model: modelUsed,
      },
    };
  } catch (err) {
    const mapped = classifyGeminiError(err);
    console.error('[MarketMate /api/vision/extract-product]', mapped.code);
    return {
      statusCode: mapped.statusCode,
      body: { code: mapped.code, error: mapped.message },
    };
  }
}

/**
 * Customer Portal: Product image recognition matched strictly against live Calabar catalog listings.
 */
export async function processVisionIdentifyProduct(rawBody: unknown): Promise<ServiceResult> {
  const body =
    typeof rawBody === 'string'
      ? (() => {
          try {
            return JSON.parse(rawBody) as Record<string, unknown>;
          } catch {
            return null;
          }
        })()
      : (rawBody as Record<string, unknown> | null);

  if (!body || typeof body !== 'object') {
    return { statusCode: 400, body: { code: 'INVALID_JSON', error: 'Request body must be valid JSON.' } };
  }

  const validation = validateVisionImageInput(body.imageBase64, body.mimeType);
  if (!validation.ok) return validation.result;

  const catalog = Array.isArray(body.catalog)
    ? (body.catalog as CatalogOfferSnapshot[]).slice(0, 300)
    : [];

  const ai = getGeminiClient();
  if (!ai) {
    return {
      statusCode: 503,
      body: {
        code: 'API_KEY_MISSING',
        error: 'Gemini Vision requires GEMINI_API_KEY configured on the server.',
      },
    };
  }

  const compactCatalog = catalog.map((c) => ({
    offerId: c.offerId,
    product: c.productName,
    brand: c.brand || '',
    size: c.size || '',
    business: c.sellerName,
    area: c.zone || c.marketName,
    priceNGN: c.price,
    unit: c.unit,
  }));

  const validOfferIds = new Set(catalog.map((c) => c.offerId));
  const model = getGeminiModel();

  try {
    const { text, modelUsed } = await callVisionWithFallback(
      ai,
      model,
      validation.mimeType,
      validation.base64Data,
      [
        'Identify the retail product shown in this image for a shopper in Calabar, Nigeria using MARKETMATE AI.',
        'Match it strictly against CALABAR_CATALOG below. ONLY include offerIds that genuinely exist verbatim in CALABAR_CATALOG.',
        'If the photographed item is not listed in CALABAR_CATALOG, return matchedOfferIds: [] and state honestly in summary that no verified Calabar store listing matches this exact item yet.',
        `CALABAR_CATALOG:\n${JSON.stringify(compactCatalog)}`,
      ].join('\n\n'),
      IDENTIFY_PRODUCT_SCHEMA
    );
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      detectedName?: string;
      detectedBrand?: string;
      detectedCategory?: string;
      summary?: string;
      matchedOfferIds?: string[];
    };

    const safeOfferIds = Array.isArray(parsed.matchedOfferIds)
      ? parsed.matchedOfferIds.filter((id): id is string => typeof id === 'string' && validOfferIds.has(id))
      : [];

    return {
      statusCode: 200,
      body: {
        detectedName: parsed.detectedName || 'Unidentified Product',
        detectedBrand: parsed.detectedBrand || '',
        detectedCategory: parsed.detectedCategory || 'Retail Product',
        summary:
          parsed.summary ||
          (safeOfferIds.length > 0
            ? 'Matched verified Calabar business listings for the product in your photo.'
            : 'No verified Calabar store listings currently match the item in this photo.'),
        matchedOfferIds: safeOfferIds,
        model: modelUsed,
      },
    };
  } catch (err) {
    const mapped = classifyGeminiError(err);
    console.error('[MarketMate /api/vision/identify-product]', mapped.code);
    return {
      statusCode: mapped.statusCode,
      body: { code: mapped.code, error: mapped.message },
    };
  }
}
