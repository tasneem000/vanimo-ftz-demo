import { query } from './postgres.js';

const DEFAULT_IDLE_DAYS = 30;
const DEFAULT_INTERVAL_MS = 24 * 60 * 60 * 1000;

function readIdleDays() {
  const parsed = Number(process.env.SESSION_IDLE_DAYS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.floor(parsed);
  }
  return DEFAULT_IDLE_DAYS;
}

function readIntervalMs() {
  const parsed = Number(process.env.SESSION_CLEANUP_INTERVAL_MS);
  if (Number.isFinite(parsed) && parsed >= 60_000) {
    return Math.floor(parsed);
  }
  return DEFAULT_INTERVAL_MS;
}

function isCleanupEnabled() {
  const raw = process.env.SESSION_CLEANUP_ENABLED?.trim().toLowerCase();
  return raw !== 'false' && raw !== '0';
}

/**
 * Deletes sessions idle longer than SESSION_IDLE_DAYS.
 * Messages and gemini_usage rows follow via ON DELETE CASCADE.
 * @returns {Promise<number>} number of deleted sessions
 */
export async function purgeIdleSessions() {
  const idleDays = readIdleDays();
  const { rowCount } = await query(
    `
      DELETE FROM chat_sessions
      WHERE last_active < NOW() - make_interval(days => $1)
    `,
    [idleDays],
  );

  const deleted = rowCount ?? 0;
  if (deleted > 0) {
    console.log(
      `[sessionCleanup] Purged ${deleted} idle session(s) older than ${idleDays} day(s)`,
    );
  }
  return deleted;
}

/**
 * Runs an immediate purge, then repeats on an interval.
 * @returns {NodeJS.Timeout | null}
 */
export function startSessionCleanup() {
  if (!isCleanupEnabled()) {
    console.log('[sessionCleanup] Disabled via SESSION_CLEANUP_ENABLED');
    return null;
  }

  const idleDays = readIdleDays();
  const intervalMs = readIntervalMs();

  console.log(
    `[sessionCleanup] Idle sessions older than ${idleDays} day(s) will be deleted (every ${Math.round(intervalMs / 60000)} min)`,
  );

  purgeIdleSessions().catch((err) => {
    console.error('[sessionCleanup] Initial purge failed:', err.message);
  });

  return setInterval(() => {
    purgeIdleSessions().catch((err) => {
      console.error('[sessionCleanup] Scheduled purge failed:', err.message);
    });
  }, intervalMs);
}
