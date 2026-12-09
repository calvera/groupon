// Check AI-proposed theme quotes are verbatim in the source text.
import { buildContainer } from '../src/container.js';

const { files, config } = buildContainer().cradle;
const read = (name: string) => files.readJson(config.outDir + name);
const t = read('ai_themes.json');
const items: Record<string, string> = Object.fromEntries([...read('sample_A.json'), ...read('sample_B.json')].map((r: { id: string; text: string }) => [r.id, r.text]));
console.log('keys', Object.keys(t), 'theme keys', Object.keys(t.themes[0]));
let ok = 0, bad = 0;
for (const th of t.themes) for (const q of (th.quotes ?? th.verbatim_quotes ?? []) as { id: string; text?: string; quote?: string }[]) {
  const text = (q.text ?? q.quote)!, id = q.id;
  if (items[id]?.includes(text)) ok++; else { bad++; console.log('BAD', th.name, id, text); }
}
console.log({ ok, bad, labelsA: Object.keys(t.labels_A).length, labelsB: Object.keys(t.labels_B).length });
