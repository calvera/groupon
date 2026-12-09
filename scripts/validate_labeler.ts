// Run the LLM labeller on the 600 sampled texts and compare it with the independent labels in out/ai_themes.json.
// Usage: npx tsx --env-file=.env scripts/validate_labeler.ts   (spends a little of the LLM budget)
import { buildContainer } from '../src/container.js';

const { files, labeler, config } = buildContainer().cradle;
const ai = files.readJson(config.outDir + 'ai_themes.json');
const ref: Record<string, string[]> = { ...ai.labels_A, ...ai.labels_B };
const items: { id: string; text: string; source: string }[] = [...files.readJson(config.outDir + 'sample_A.json'), ...files.readJson(config.outDir + 'sample_B.json')];
const run = await labeler.label(items);
console.log('stats', run.stats);

const themes: string[] = ai.themes.map((t: { name: string }) => t.name);
const byText = new Map(items.map((i) => [i.id, i.text]));
let quotes = 0, verbatim = 0;
const tally: Record<string, { tp: number; fp: number; fn: number }> = Object.fromEntries(themes.map((t) => [t, { tp: 0, fp: 0, fn: 0 }]));
for (const it of items) {
  const hits = run.labels[it.id];
  if (!hits) continue;
  for (const h of hits) { quotes++; if (h.quote && byText.get(it.id)!.includes(h.quote)) verbatim++; }
  const got = new Set(hits.map((h) => h.theme)), want = new Set(ref[it.id] ?? []);
  for (const t of themes) {
    const c = tally[t]!;
    if (got.has(t) && want.has(t)) c.tp++; else if (got.has(t)) c.fp++; else if (want.has(t)) c.fn++;
  }
}
console.log('quotes verbatim', verbatim, '/', quotes);
for (const t of themes) { const { tp, fp, fn } = tally[t]!; console.log(t.padEnd(28), `P=${(tp / (tp + fp || 1)).toFixed(2)} R=${(tp / (tp + fn || 1)).toFixed(2)}  tp=${tp} fp=${fp} fn=${fn}`); }
