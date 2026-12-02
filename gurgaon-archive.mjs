import { readFileSync } from 'node:fs';
import { normalizeArchive } from './mandi-services.mjs';

// Archived Gurgaon prices (last 30 days of the 2026 Agmarknet file). Rebuild with scripts/build-gurgaon-history.py.
const FILE = new URL('./data/gurgaon-history-2026.json', import.meta.url);
let cached;

export function archiveRecords(retrievedAt) {
  try {
    cached ??= JSON.parse(readFileSync(FILE, 'utf8'));
  } catch {
    return { records: [], meta: null };
  }
  const records = cached.rows.map(row => normalizeArchive(row, cached.meta, retrievedAt));
  return { records, meta: cached.meta };
}
