// Label notes, reviews and refund reasons with the LLM; write out/labels_<source>.json and out/merchant_flags.json.
// Usage: npx tsx --env-file=.env scripts/label_texts.ts [notes|reviews|refunds ...]   (default: all three)
import { SOURCES, type Source } from '../src/services/texts.js';
import { buildFlags, mergeFlags, type Hit } from '../src/domain/flags.js';
import { buildContainer } from '../src/container.js';

const { files, labeler, texts, config } = buildContainer().cradle;
const wanted = (process.argv.slice(2).length ? process.argv.slice(2) : SOURCES) as Source[];

for (const source of wanted) {
  const run = await labeler.label(texts.load(source));
  files.write(`${config.outDir}labels_${source}.json`, JSON.stringify(run.labels));
  files.write(`${config.outDir}flagged_${source}.json`, JSON.stringify(run.flagged, null, 1));
  console.log(source, run.stats);
}

const maps = SOURCES.filter((s) => files.exists(`${config.outDir}labels_${s}.json`)).map((s) => {
  const labels: Record<string, Hit[]> = files.readJson(`${config.outDir}labels_${s}.json`);
  return buildFlags(s, texts.load(s).filter((t) => labels[t.id]).map((t) => ({ ...t, hits: labels[t.id]! })));
});
const flags = mergeFlags(maps);
files.write(config.outDir + 'merchant_flags.json', JSON.stringify(flags));
console.log('merchants with flags', Object.keys(flags).length, 'flags', Object.values(flags).reduce((n, f) => n + f.length, 0));
