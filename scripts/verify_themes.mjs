// Check AI-proposed theme quotes are verbatim in the source text.
import { readFileSync } from 'node:fs';
const t = JSON.parse(readFileSync('out/ai_themes.json'));
const items = Object.fromEntries([...JSON.parse(readFileSync('out/sample_A.json')), ...JSON.parse(readFileSync('out/sample_B.json'))].map((r) => [r.id, r.text]));
console.log('keys', Object.keys(t), 'theme keys', Object.keys(t.themes[0]));
let ok = 0, bad = 0;
for (const th of t.themes) for (const q of th.quotes ?? th.verbatim_quotes ?? []) {
  const text = q.text ?? q.quote, id = q.id;
  if (items[id]?.includes(text)) ok++; else { bad++; console.log('BAD', th.name, id, text); }
}
console.log({ ok, bad, labelsA: Object.keys(t.labels_A).length, labelsB: Object.keys(t.labels_B).length });
