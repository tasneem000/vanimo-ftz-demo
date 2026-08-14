import {
  assertProductionCorsOrigins,
  parseCorsOrigins,
} from './corsOrigins.js';

const REQUIRED_ENV_KEYS = [
  'PORT',
  'DATABASE_URL',
  'GEMINI_API_KEY',
  'FRONTEND_URL',
];

/**
 * Ensures required environment variables are present before the server boots.
 * Throws a clear error and terminates the process if any key is missing.
 */
export function validateEnv() {
  const missing = REQUIRED_ENV_KEYS.filter((key) => {
    const value = process.env[key];
    return typeof value !== 'string' || value.trim() === '';
  });

  if (missing.length > 0) {
    const message = `Missing required environment variables: ${missing.join(', ')}. Check server/.env against .env.example.`;
    console.error(message);
    throw new Error(message);
  }

  const origins = parseCorsOrigins(process.env.FRONTEND_URL);
  try {
    assertProductionCorsOrigins(origins);
  } catch (err) {
    console.error(err.message);
    throw err;
  }

  if (process.env.NODE_ENV === 'production') {
    const publicApiUrl = process.env.PUBLIC_API_URL?.trim();
    if (publicApiUrl) {
      try {
        const url = new URL(publicApiUrl);
        if (url.protocol !== 'https:') {
          throw new Error(
            'PUBLIC_API_URL must use https:// in production so the embed widget does not call a plaintext API.',
          );
        }
      } catch (err) {
        if (err instanceof TypeError) {
          throw new Error(`PUBLIC_API_URL is not a valid URL: ${publicApiUrl}`);
        }
        console.error(err.message);
        throw err;
      }
    } else {
      console.warn(
        '[validateEnv] PUBLIC_API_URL is not set. Ensure the chat widget data-api-base-url points at an https:// API in production.',
      );
    }
  }
}
