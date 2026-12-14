import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildGeminiPromptContext,
  hydrateGeminiResponse,
} from '../src/utils/geminiGrounding.ts';
import type {
  GeminiAssistantRequestPayload,
  GeminiStructuredResponse,
} from '../src/utils/geminiGrounding.ts';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

const MAX_QUERY_LENGTH = 800;
const MAX_CATALOG_ITEMS = 350;
const MAX_HISTORY_ITEMS = 20;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ASSISTANT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyText: {
      type: Type.STRING,
      description:
        'Concise, practical Calabar retail discovery response in 2-5 plain sentences referencing only real products, businesses, locations, and Naira prices from CALABAR_CATALOG.',
    },
    recommendedOfferIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Up to 8 exact offerId strings from CALABAR_CATALOG when recommending specific products or Calabar businesses.',
    },
    comparison: {
      type: Type.OBJECT,
      description:
        'Include when the user asks to compare prices of a single product across businesses or Calabar areas.',
      properties: {
        productQuery: {
          type: Type.STRING,
          description: 'Name of the compared product.',
        },
        offerIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exact offerId strings from CALABAR_CATALOG to display in the comparison table.',
        },
        unitNote: {
          type: Type.STRING,
          description:
            'Explicit note reminding shoppers whether sizes, packaging, and units match or differ across listed offers.',
        },
      },
      required: ['productQuery', 'offerIds', 'unitNote'],
    },
    multiComparisons: {
      type: Type.ARRAY,
      description:
        'Include when the user asks for 2 or more distinct items or categories (e.g., Nivea body lotion, Indomie noodles, a cleaning product, and wine). Provide one comparison block per matched product.',
      items: {
        type: Type.OBJECT,
        properties: {
          productQuery: { type: Type.STRING },
          categoryLabel: { type: Type.STRING },
          offerIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          unitNote: { type: Type.STRING },
        },
        required: ['productQuery', 'categoryLabel', 'offerIds', 'unitNote'],
      },
    },
    shoppingList: {
      type: Type.OBJECT,
      description:
        'Include when the user requests a shopping list, meal basket, budget plan, or cost optimization of an existing list.',
      properties: {
        title: {
          type: Type.STRING,
          description: 'Short clear title such as Family Shopping Plan (₦25,000 Budget).',
        },
        budget: {
          type: Type.NUMBER,
          description: 'Target budget in Nigerian Naira (numeric).',
        },
        savingsNote: {
          type: Type.STRING,
          description: 'Optional short note summarizing savings achieved.',
        },
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              offerId: {
                type: Type.STRING,
                description: 'Exact offerId from CALABAR_CATALOG (must not be Out of stock).',
              },
              quantity: {
                type: Type.INTEGER,
                description: 'Positive integer quantity (1 to 10) such that total cost fits within budget.',
              },
            },
            required: ['offerId', 'quantity'],
          },
        },
      },
      required: ['title', 'budget', 'items'],
    },
    followUpSuggestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 short clickable follow-up questions tailored to Calabar retail discovery.',
    },
  },
  required: ['replyText'],
};

export const FAST_FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  primaryModel: string,
  systemInstruction: string,
  userPrompt: string
): Promise<{ text: string; modelUsed: string }> {
  const modelsToTry =
    primaryModel === FAST_FALLBACK_GEMINI_MODEL
      ? [primaryModel]
      : [primaryModel, FAST_FALLBACK_GEMINI_MODEL];

  let lastError: unknown;
  for (let idx = 0; idx < modelsToTry.length; idx += 1) {
    const candidateModel = modelsToTry[idx];
    const isPrimaryWithFallback = idx === 0 && modelsToTry.length > 1;
    try {
      const requestPromise = ai.models.generateContent({
        model: candidateModel,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: ASSISTANT_RESPONSE_SCHEMA,
          ...(candidateModel === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      });
      const response = await withTimeout(
        requestPromise,
        isPrimaryWithFallback ? 8500 : 18000,
        candidateModel
      );
      const text = response.text?.trim();
      if (!text) {
        throw new Error('Gemini returned an empty response payload.');
      }
      return { text, modelUsed: candidateModel };
    } catch (err: unknown) {
      lastError = err;
      const rawMessage = err instanceof Error ? err.message : String(err ?? '');
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const isAuthFailure =
        status === 403 ||
        rawMessage.includes('API_KEY_INVALID') ||
        rawMessage.includes('PERMISSION_DENIED');
      if (isAuthFailure) {
        break;
      }
    }
  }
  throw lastError;
}

export function classifyGeminiError(err: unknown): {
  statusCode: number;
  message: string;
  code: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 0;

  if (rawMessage.includes('API_KEY_INVALID')) {
    return {
      statusCode: 400,
      code: 'API_KEY_INVALID',
      message:
        'The configured Gemini API key was rejected. Verify GEMINI_API_KEY in your server environment variables.',
    };
  }
  if (status === 400) {
    return {
      statusCode: 400,
      code: 'INVALID_ARGUMENT',
      message: 'The AI request parameters were rejected. Please simplify your query and try again.',
    };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
      message:
        'Gemini API permission denied. Verify GEMINI_API_KEY and model access in your server environment variables.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      statusCode: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: 'Gemini API rate limit or quota reached. Please try again in a moment.',
    };
  }
  return {
    statusCode: 502,
    code: 'GEMINI_UPSTREAM_ERROR',
    message: 'Live Gemini AI could not complete this request right now.',
  };
}

export interface ServiceResult {
  statusCode: number;
  body: Record<string, unknown>;
}

export function getAssistantHealthResult(): ServiceResult {
  return {
    statusCode: 200,
    body: {
      geminiConfigured: Boolean(getGeminiClient()),
      model: getGeminiModel(),
    },
  };
}

export async function processAssistantRequest(rawBody: unknown): Promise<ServiceResult> {
  let parsedBody: Partial<GeminiAssistantRequestPayload> | undefined;

  if (typeof rawBody === 'string') {
    try {
      parsedBody = JSON.parse(rawBody) as Partial<GeminiAssistantRequestPayload>;
    } catch {
      return {
        statusCode: 400,
        body: {
          code: 'INVALID_JSON',
          error: 'Request body must be valid JSON.',
        },
      };
    }
  } else if (rawBody && typeof rawBody === 'object') {
    parsedBody = rawBody as Partial<GeminiAssistantRequestPayload>;
  }

  const query = typeof parsedBody?.query === 'string' ? parsedBody.query.trim() : '';
  const catalog = Array.isArray(parsedBody?.catalog)
    ? parsedBody.catalog.slice(0, MAX_CATALOG_ITEMS)
    : [];
  const markets = Array.isArray(parsedBody?.markets) ? parsedBody.markets.slice(0, 20) : [];
  const history = Array.isArray(parsedBody?.history)
    ? parsedBody.history.slice(-MAX_HISTORY_ITEMS)
    : [];

  if (!query || query.length > MAX_QUERY_LENGTH) {
    return {
      statusCode: 400,
      body: {
        code: 'INVALID_QUERY',
        error: `Please enter a shopping question between 1 and ${MAX_QUERY_LENGTH} characters.`,
      },
    };
  }

  if (catalog.length === 0) {
    return {
      statusCode: 400,
      body: {
        code: 'EMPTY_CATALOG',
        error: 'No active Calabar catalog records were provided for grounding.',
      },
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      statusCode: 503,
      body: {
        code: 'API_KEY_MISSING',
        error:
          'Live Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in your server environment variables, or switch to the Local Calabar Engine.',
      },
    };
  }

  const model = getGeminiModel();

  try {
    const { systemInstruction, userPrompt } = buildGeminiPromptContext({
      query,
      history,
      catalog,
      markets,
      lastShoppingList: Array.isArray(parsedBody?.lastShoppingList)
        ? parsedBody.lastShoppingList
        : undefined,
      lastBudget: typeof parsedBody?.lastBudget === 'number' ? parsedBody.lastBudget : undefined,
    });

    const { text: rawText, modelUsed } = await callGeminiWithRetry(
      ai,
      model,
      systemInstruction,
      userPrompt
    );
    const cleanedJson = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleanedJson) as GeminiStructuredResponse;
    const hydrated = hydrateGeminiResponse(parsed, catalog);

    return {
      statusCode: 200,
      body: {
        message: hydrated,
        model: modelUsed,
      },
    };
  } catch (err) {
    const mapped = classifyGeminiError(err);
    console.error('[MarketMate /api/assistant]', mapped.code);
    return {
      statusCode: mapped.statusCode,
      body: {
        code: mapped.code,
        error: mapped.message,
      },
    };
  }
}
