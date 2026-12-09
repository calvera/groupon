// Usage: node scripts/gen_suppressions.mjs [YYYY-MM-DD] [out.csv]   (default: today, routing/input/suppressions.csv)
import { writeFileSync } from 'node:fs';
import { readCsv } from '../src/csv.js';
import { suppressionRows, toCsv } from '../src/suppressions.js';

const asOf = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const out = process.argv[3] ?? 'routing/input/suppressions.csv';
const rows = suppressionRows(readCsv('data/auto_replenish_schedules.csv'), asOf);
writeFileSync(out, toCsv(rows));
console.log(`${rows.length} deals suppressed as of ${asOf} -> ${out}`);
