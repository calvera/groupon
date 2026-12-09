// Usage: npx tsx scripts/gen_suppressions.ts [YYYY-MM-DD] [out.csv] [holdoutShare]
// Defaults: today, routing/input/suppressions.csv, 0.2. Holdout deals keep their tasks; the file carries the rest.
import { suppressionRows, toCsv } from '../src/domain/suppressions.js';
import { arm } from '../src/domain/holdout.js';
import { buildContainer } from '../src/container.js';

const { files, config } = buildContainer().cradle;

const asOf = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const out = process.argv[3] ?? 'routing/input/suppressions.csv';
const share = +(process.argv[4] ?? 0.2);
const eligible = suppressionRows(files.readCsv(config.dataDir + 'auto_replenish_schedules.csv'), asOf);
const rows = eligible.filter((r) => arm(r.deal_id, share) === 'suppress');
files.write(out, toCsv(rows));
files.write(config.outDir + 'holdout_assignment.csv', 'deal_id,arm\n' + eligible.map((r) => `${r.deal_id},${arm(r.deal_id, share)}`).join('\n') + '\n');
console.log(`${eligible.length} eligible, ${rows.length} suppressed, ${eligible.length - rows.length} holdout (still get tasks) as of ${asOf} -> ${out}`);
