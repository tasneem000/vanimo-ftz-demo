import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from './postgres.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function migrate() {
  const sqlPath = path.join(__dirname, 'init.sql');
  const sql = await fs.readFile(sqlPath, 'utf8');

  try {
    await query(sql);
    console.log('Database schema is up to date');
  } catch (err) {
    console.error('Database migration failed:', err.message);
    throw err;
  }
}
