// Agreement between the bulk reply labels and the independent sample A/B labels, per chunk and theme.
import { readFileSync, existsSync } from 'node:fs';
const ai = JSON.parse(readFileSync('out/ai_themes.json'));
const ref = { ...ai.labels_A, ...ai.labels_B };
const reps = new Set([...JSON.parse(readFileSync('out/sample_A.json')), ...JSON.parse(readFileSync('out/sample_B.json'))].filter((r) => r.source === 'reply').map((r) => r.id));
const themes = JSON.parse(readFileSync('out/reply_codebook.json')).map((t) => t.name);
for (let c = 1; c <= 4; c++) {
  const f = `out/reply_labels_${c}.json`;
  if (!existsSync(f)) { console.log('chunk', c, 'missing'); continue; }
  const L = JSON.parse(readFileSync(f));
  const ids = Object.keys(L).filter((id) => reps.has(id));
  let agree = 0, cells = 0;
  const per = {};
  for (const id of ids) for (const t of themes) {
    const a = (L[id] ?? []).includes(t), b = (ref[id] ?? []).includes(t);
    cells++; if (a === b) agree++;
    if (a !== b) per[t] = (per[t] ?? 0) + 1;
  }
  console.log('chunk', c, 'n overlap', ids.length, 'cell agreement', (agree / cells).toFixed(3), 'disagreements by theme', per);
}
