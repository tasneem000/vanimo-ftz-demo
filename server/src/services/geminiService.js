import { GoogleGenAI } from '@google/genai';
import { getSystemInstruction } from '../config/systemPrompt.js';
import { budgetHistory } from '../utils/contextBudget.js';
import { dropIncompleteTrailingTable } from '../utils/markdownReply.js';
import { ensureGeminiCache, GEMINI_MODEL_ID } from './geminiCache.js';

const REQUEST_TIMEOUT_MS = 45_000;
/** Visible reply cap. Gemini 2.5 thinking tokens also count toward this unless thinking is off. */
const MAX_OUTPUT_TOKENS = 1536;

export const SECRETARIAT_SERVICE_MESSAGE =
  'We are temporarily unable to complete your investment inquiry due to a service interruption. ' +
  'For immediate assistance, please contact the Secretariat of Vanimo Free Trade Zone Holdings Limited ' +
  'directly at invest@vanimoftz.gov.pg or +675 7000 0000.';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

/**
 * Error thrown when Gemini fails or returns an empty payload.
 * Carries HTTP status for the route layer.
 */
export class GeminiServiceError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, cause?: unknown }} [options]
   */
  constructor(message, { status = 503, cause } = {}) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'GeminiServiceError';
    this.status = status;
  }
}

/**
 * Maps application chat turns into Gemini `contents` entries.
 * Application role `assistant` is sent as Gemini role `model`.
 *
 * @param {{ role: 'user' | 'assistant', content: string }[]} history
 * @returns {{ role: 'user' | 'model', parts: { text: string }[] }[]}
 */
function toGeminiContents(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .filter((message) => message && typeof message.content === 'string' && message.content.trim())
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }));
}

function logUsage(usage, cached) {
  if (!usage) return;
  console.log('[geminiService] usageMetadata', {
    cached,
    promptTokenCount: usage.promptTokenCount,
    candidatesTokenCount: usage.candidatesTokenCount,
    cachedContentTokenCount: usage.cachedContentTokenCount,
    thoughtsTokenCount: usage.thoughtsTokenCount,
    totalTokenCount: usage.totalTokenCount,
  });
}

function isCacheMissError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('cachedcontent') ||
    msg.includes('cached content') ||
    msg.includes('cache') ||
    err?.status === 404
  );
}

function withoutThinkingConfig(config) {
  const next = { ...config };
  delete next.thinkingConfig;
  return next;
}

function isThinkingConfigError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('thinkingconfig') ||
    msg.includes('thinking_config') ||
    msg.includes('thinkingbudget') ||
    msg.includes('thinking budget')
  );
}

/**
 * @param {{ contents: object[], config: object }} params
 */
async function generateContent({ contents, config }) {
  try {
    return await ai.models.generateContent({
      model: GEMINI_MODEL_ID,
      contents,
      config,
    });
  } catch (err) {
    if (!isThinkingConfigError(err)) {
      throw err;
    }
    console.warn(
      '[geminiService] thinkingConfig rejected; retrying without it:',
      err.message,
    );
    return ai.models.generateContent({
      model: GEMINI_MODEL_ID,
      contents,
      config: withoutThinkingConfig(config),
    });
  }
}

/**
 * Generates an investment-advisor reply from Gemini using the compact brief
 * (explicit cache when available). Throws GeminiServiceError on failure.
 *
 * @param {{ role: 'user' | 'assistant', content: string }[]} history
 * @param {string} userPrompt
 * @returns {Promise<{ text: string, usage?: object, cached: boolean }>}
 */
export async function generateGeminiReply(history, userPrompt) {
  const contents = [
    ...toGeminiContents(budgetHistory(history)),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const baseConfig = {
    temperature: 0.2,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    // Gemini 2.5 Flash otherwise spends the output budget on hidden thinking and truncates tables mid-row.
    thinkingConfig: {
      thinkingBudget: 0,
    },
    httpOptions: {
      timeout: REQUEST_TIMEOUT_MS,
    },
  };

  try {
    const cacheName = await ensureGeminiCache();
    let response;
    let cached = false;

    if (cacheName) {
      try {
        response = await generateContent({
          contents,
          config: {
            ...baseConfig,
            cachedContent: cacheName,
          },
        });
        cached = true;
      } catch (err) {
        if (!isCacheMissError(err)) {
          throw err;
        }
        console.warn(
          '[geminiService] Cached generate failed; falling back to uncached compact prompt:',
          err.message,
        );
      }
    }

    if (!response) {
      response = await generateContent({
        contents,
        config: {
          ...baseConfig,
          systemInstruction: getSystemInstruction(),
        },
      });
      cached = false;
    }

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiServiceError('Gemini returned an empty response');
    }

    const finishReason = response.candidates?.[0]?.finishReason;
    if (finishReason && finishReason !== 'STOP') {
      console.warn('[geminiService] Non-STOP finishReason', { finishReason, cached });
    }

    logUsage(response.usageMetadata, cached);

    const cleaned = dropIncompleteTrailingTable(text);

    return {
      text: cleaned || text,
      usage: response.usageMetadata,
      cached,
    };
  } catch (err) {
    if (err instanceof GeminiServiceError) {
      console.error('[geminiService] Gemini request failed:', {
        name: err.name,
        message: err.message,
        status: err.status,
      });
      throw err;
    }

    console.error('[geminiService] Gemini request failed:', {
      name: err?.name,
      message: err?.message,
      status: err?.status,
      stack: err?.stack,
    });

    throw new GeminiServiceError(SECRETARIAT_SERVICE_MESSAGE, {
      status: 503,
      cause: err,
    });
  }
}
