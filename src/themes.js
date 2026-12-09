import { readFileSync } from 'node:fs';

/** Mojibake and whitespace cleanup for free text. */
export const clean = (t) => t.replace(/â€™/g, "'").replace(/â€“/g, '-').replace(/\s+/g, ' ').trim();

/** Compile AI-proposed cue phrases (out/ai_themes.json) into one regex per theme. */
export function compileThemes(path = 'out/ai_themes.json') {
  const { themes } = JSON.parse(readFileSync(path));
  return themes.map((t) => ({ name: t.name, implication: t.call_implication, re: new RegExp(t.cues.join('|'), 'i') }));
}

/** Theme names whose cues match the text. */
export const tag = (themes, text) => themes.filter((t) => t.re.test(clean(text))).map((t) => t.name);
