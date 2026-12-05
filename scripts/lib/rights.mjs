import { readFileSync } from 'node:fs';

const ledgerPath = new URL('../../config/data-rights.json', import.meta.url);

export function blockLegacyPipeline() {
  const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8'));
  throw new Error(`Legacy pipeline unavailable (status: ${ledger.legacyPipeline}). Source-level rights enforcement is required before reactivation.`);
}
