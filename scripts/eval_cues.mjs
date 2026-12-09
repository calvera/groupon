// Precision/recall of cue rules against the AI's blind labels on sample B (and A for reference).
import { readFileSync } from 'node:fs';
import { compileThemes, tag } from '../src/themes.js';
const ai = JSON.parse(readFileSync('out/ai_themes.json'));
const themes = compileThemes();
for (const [set, labels] of [['A', ai.labels_A], ['B', ai.labels_B]]) {
  const items = JSON.parse(readFileSync(`out/sample_${set}.json`));
  console.log(`--- sample ${set}`);
  for (const th of themes) {
    let tp = 0, fp = 0, fn = 0;
    for (const it of items) {
      const truth = (labels[it.id] ?? []).includes(th.name), pred = tag([th], it.text).length > 0;
      if (truth && pred) tp++; else if (pred) fp++; else if (truth) fn++;
    }
    console.log(th.name.padEnd(28), `P=${(tp / (tp + fp || 1)).toFixed(2)} R=${(tp / (tp + fn || 1)).toFixed(2)}  tp=${tp} fp=${fp} fn=${fn}`);
  }
}
