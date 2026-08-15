import { GoogleGenAI } from '@google/genai';
import { getSystemInstruction } from '../config/systemPrompt.js';

const DEFAULT_GEMINI_MODEL_ID = 'gemini-3.5-flash';

/** Gemini 2.5 Flash is blocked for new API projects (404). Override with GEMINI_MODEL_ID. */
export const GEMINI_MODEL_ID =
  process.env.GEMINI_MODEL_ID?.trim() || DEFAULT_GEMINI_MODEL_ID;
const DISPLAY_NAME = 'vanimo-ftz-compact-v2';
const REFRESH_BUFFER_MS = 10 * 60 * 1000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

/** @type {{ name: string, expireAt: number } | null} */
let cacheState = null;

/** Skip create/refresh until this timestamp after a quota/tier 429. */
let skipCacheUntil = 0;
const QUOTA_COOLDOWN_MS = 60 * 60 * 1000;

function cacheEnabled() {
  const raw = process.env.GEMINI_CACHE_ENABLED?.trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  return true;
}

function ttlSeconds() {
  const parsed = Number.parseInt(process.env.GEMINI_CACHE_TTL_SECONDS || '3600', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}

function isCacheFresh() {
  if (!cacheState?.name) return false;
  return Date.now() < cacheState.expireAt - REFRESH_BUFFER_MS;
}

/**
 * Creates or refreshes the explicit Gemini cache of persona + compact KB.
 * @returns {Promise<string | null>} Cache resource name, or null if disabled/failed.
 */
export async function ensureGeminiCache() {
  if (!cacheEnabled()) {
    return null;
  }

  if (Date.now() < skipCacheUntil) {
    return null;
  }

  if (isCacheFresh()) {
    return cacheState.name;
  }

  const ttl = `${ttlSeconds()}s`;

  try {
    if (cacheState?.name) {
      const updated = await ai.caches.update({
        name: cacheState.name,
        config: { ttl },
      });
      cacheState = {
        name: updated.name || cacheState.name,
        expireAt: Date.now() + ttlSeconds() * 1000,
      };
      console.log(`[geminiCache] Refreshed TTL for ${cacheState.name}`);
      return cacheState.name;
    }
  } catch (err) {
    console.warn('[geminiCache] TTL refresh failed; creating a new cache:', err.message);
    cacheState = null;
  }

  try {
    const created = await ai.caches.create({
      model: GEMINI_MODEL_ID,
      config: {
        displayName: DISPLAY_NAME,
        systemInstruction: getSystemInstruction(),
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Acknowledge the cached Vanimo FTZ institutional brief. Subsequent turns will ask investment questions.',
              },
            ],
          },
        ],
        ttl,
      },
    });

    const name = created.name;
    if (!name) {
      throw new Error('Cache create returned no name');
    }

    cacheState = {
      name,
      expireAt: Date.now() + ttlSeconds() * 1000,
    };

    const cachedTokens =
      created.usageMetadata?.totalTokenCount ??
      created.usageMetadata?.textCount;

    console.log(
      `[geminiCache] Created ${name}` +
        (cachedTokens != null ? ` (tokens=${cachedTokens})` : ''),
    );

    return name;
  } catch (err) {
    console.error('[geminiCache] Failed to create context cache:', err.message);
    cacheState = null;

    const msg = String(err?.message || '');
    const isQuotaOrDenied =
      err?.status === 429 ||
      err?.status === 403 ||
      msg.includes('429') ||
      msg.includes('403') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      msg.includes('PERMISSION_DENIED') ||
      msg.includes('limit exceeded') ||
      msg.includes('denied access');

    if (isQuotaOrDenied) {
      skipCacheUntil = Date.now() + QUOTA_COOLDOWN_MS;
      console.warn(
        `[geminiCache] Explicit cache unavailable for this project/tier; skipping retries for ${Math.round(QUOTA_COOLDOWN_MS / 60000)} min. Chat will use the compact systemInstruction uncached.`,
      );
    }

    return null;
  }
}

/**
 * Best-effort warm during server boot. Chat still works if this fails.
 */
export async function warmGeminiCache() {
  console.log(`[geminiCache] Using model ${GEMINI_MODEL_ID}`);
  const name = await ensureGeminiCache();
  if (!name) {
    console.warn('[geminiCache] Cache not active; generate path will send compact systemInstruction uncached.');
  }
}
