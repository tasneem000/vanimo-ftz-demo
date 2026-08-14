import pg from 'pg';

const { Pool } = pg;

/**
 * Decides whether the Postgres pool should use TLS.
 * - DATABASE_SSL=true|false forces the choice
 * - Otherwise: SSL for non-localhost hosts (Supabase, managed Postgres)
 *
 * @param {string | undefined} connectionString
 * @returns {boolean}
 */
export function shouldUseDatabaseSsl(connectionString = process.env.DATABASE_URL) {
  const forced = process.env.DATABASE_SSL?.trim().toLowerCase();
  if (forced === 'true' || forced === '1') return true;
  if (forced === 'false' || forced === '0') return false;

  if (!connectionString) return process.env.NODE_ENV === 'production';

  try {
    const normalized = connectionString.includes('://')
      ? connectionString
      : `postgres://${connectionString}`;
    const { hostname } = new URL(normalized);
    return hostname !== 'localhost' && hostname !== '127.0.0.1';
  } catch {
    return process.env.NODE_ENV === 'production';
  }
}

/**
 * Builds pg SSL options.
 * Managed Postgres (Supabase, Neon, etc.) often presents a custom/self-signed
 * CA. In development we do not require a publicly trusted chain unless
 * DATABASE_SSL_REJECT_UNAUTHORIZED=true. Production still verifies unless
 * you explicitly set DATABASE_SSL_REJECT_UNAUTHORIZED=false.
 *
 * @returns {false | { rejectUnauthorized: boolean }}
 */
export function getDatabaseSslConfig() {
  if (!shouldUseDatabaseSsl()) {
    return false;
  }

  const forced = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase();
  let rejectUnauthorized;

  if (forced === 'false' || forced === '0') {
    rejectUnauthorized = false;
  } else if (forced === 'true' || forced === '1') {
    rejectUnauthorized = true;
  } else {
    rejectUnauthorized = process.env.NODE_ENV === 'production';
  }

  return { rejectUnauthorized };
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: getDatabaseSslConfig(),
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL client error:', err);
});

export async function query(text, params) {
  try {
    return await pool.query(text, params);
  } catch (err) {
    console.error('PostgreSQL query failed:', err.message);
    throw err;
  }
}

/**
 * Runs `fn` inside a single Postgres transaction.
 * @param {(client: import('pg').PoolClient) => Promise<T>} fn
 * @returns {Promise<T>}
 * @template T
 */
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('PostgreSQL rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function testDbConnection() {
  await query('SELECT 1');
  return true;
}

export default pool;
