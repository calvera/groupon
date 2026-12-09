// Agreement between the bulk reply labels and the independent sample A/B labels, per chunk and theme.
import { buildContainer } from '../src/container.js';

const { files, config } = buildContainer().cradle;
const read = (name: string) => files.readJson(config.outDir + name);
const ai = read('ai_themes.json');
const ref = { ...ai.labels_A, ...ai.labels_B };
const reps = new Set([...read('sample_A.json'), ...read('sample_B.json')].filter((r: { source: string }) => r.source === 'reply').map((r: { id: string }) => r.id));
const themes = read('reply_codebook.json').map((t: { name: string }) => t.name);
for (let c = 1; c <= 4; c++) {
  const f = `reply_labels_${c}.json`;
  if (!files.exists(config.outDir + f)) { console.log('chunk', c, 'missing'); continue; }
  const L: Record<string, string[]> = read(f);
  const ids = Object.keys(L).filter((id) => reps.has(id));
  let agree = 0, cells = 0;
  const per: Record<string, number> = {};
  for (const id of ids) for (const t of themes) {
    const a = (L[id] ?? []).includes(t), b = (ref[id] ?? []).includes(t);
    cells++; if (a === b) agree++;
    if (a !== b) per[t] = (per[t] ?? 0) + 1;
  }
  console.log('chunk', c, 'n overlap', ids.length, 'cell agreement', (agree / cells).toFixed(3), 'disagreements by theme', per);
}
