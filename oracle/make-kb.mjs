import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sources } from './public/cases.js';

const output = process.argv[2];
if (!output) throw new Error('Usage: node oracle/make-kb.mjs <output-dir>');

const key = '2026-11';
const rows = Object.entries(sources).map(([id, source]) => ({
  titleJa: source.title.ja,
  title: source.title.en,
  summary: `${source.fact.ja} / ${source.fact.en}`,
  source: `Aster Booking fictional fixture ${id}`,
  url: `https://aster-booking.example.invalid/faq/${id}`,
  date: source.date,
}));
await mkdir(join(output, 'shards'), { recursive: true });
await writeFile(join(output, 'manifest.json'), JSON.stringify({ shards: [{ key }] }));
await writeFile(join(output, 'shards', `${key}.jsonl`), rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
