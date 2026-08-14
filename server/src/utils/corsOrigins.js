/**
 * Parses FRONTEND_URL into a list of allowed CORS origins.
 * Supports a single origin or a comma-separated list.
 *
 * Example:
 * FRONTEND_URL=http://localhost:3000,https://vanimoftz.com.pg,https://www.vanimoftz.com.pg
 *
 * @param {string | undefined} raw
 * @returns {string[]}
 */
export function parseCorsOrigins(raw = process.env.FRONTEND_URL) {
  const defaults = [
    'http://localhost:3000',
    'http://localhost:4173',
  ];

  if (typeof raw !== 'string' || raw.trim() === '') {
    return defaults;
  }

  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

  return origins.length > 0 ? origins : defaults;
}

/**
 * Builds an Express `cors` origin callback that only allows configured hosts.
 * @param {string[]} [allowedOrigins]
 * @returns {(origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => void}
 */
export function createCorsOriginDelegate(allowedOrigins = parseCorsOrigins()) {
  const allowed = new Set(allowedOrigins);

  return (origin, callback) => {
    // Non-browser clients (curl, server-to-server, same-origin) may omit Origin.
    if (!origin) {
      callback(null, true);
      return;
    }

    if (allowed.has(origin)) {
      callback(null, true);
      return;
    }

    callback(null, false);
  };
}

/**
 * In production, require HTTPS origins (localhost exempt for emergency debugging).
 * @param {string[]} origins
 */
export function assertProductionCorsOrigins(origins) {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  const insecure = origins.filter((origin) => {
    try {
      const url = new URL(origin);
      const isLocal =
        url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      return url.protocol !== 'https:' && !isLocal;
    } catch {
      return true;
    }
  });

  if (insecure.length > 0) {
    throw new Error(
      `Production FRONTEND_URL must use https:// origins (got: ${insecure.join(', ')}). ` +
        `Example: FRONTEND_URL=https://vanimoftz.com.pg,https://www.vanimoftz.com.pg`,
    );
  }
}
