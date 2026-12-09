// Split merchant alert replies into chunks for AI labelling. Skips injection-looking replies
// (out/reply_flagged.json, for human review) and texts already labelled or repeated (cache by normalized text).
// Usage: npx tsx scripts/chunk_replies.ts [outDir=out/]
import { clean } from '../src/domain/themes.js';
import { key, injectionHits } from '../src/domain/guard.js';
import { textCache } from '../src/domain/labelCache.js';
import { buildContainer } from '../src/container.js';

const { files, replies, config } = buildContainer().cradle;
const dir = process.argv[2] ?? config.outDir;
const all = files.readCsv(config.dataDir + 'deal_alert_replies.csv');
const seen = textCache(all, replies.loadLabels());
const flagged: { id: string; text: string; hits: string[] }[] = [], rows: { id: string; text: string }[] = [];
let cached = 0, dupes = 0;
for (const r of all) {
  const hits = injectionHits(r.text);
  if (hits.length) { flagged.push({ id: r.reply_id!, text: clean(r.text!), hits }); continue; }
  const k = key(r.text!);
  if (k in seen) { cached++; continue; }
  seen[k] = null; // a later copy of this text is not sent again; it takes the label via textCache
  rows.push({ id: r.reply_id!, text: clean(r.text!) });
}
const N = 4, size = Math.ceil(rows.length / N);
for (let i = 0; i < N; i++) files.write(`${dir}replies_${i + 1}.json`, JSON.stringify(rows.slice(i * size, (i + 1) * size)));
files.write(`${dir}reply_flagged.json`, JSON.stringify(flagged, null, 1));
console.log({ total: all.length, toLabel: rows.length, cached, flagged: flagged.length, size });
