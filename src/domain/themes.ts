/** Mojibake and whitespace cleanup for free text. */
export const clean = (t: string) => t.replace(/â€™/g, "'").replace(/â€“/g, '-').replace(/\s+/g, ' ').trim();

export interface Theme { name: string; implication: string; re: RegExp }
interface ThemeFile { themes: { name: string; call_implication: string; cues: string[] }[] }

/** Compile AI-proposed cue phrases (the parsed out/ai_themes.json) into one regex per theme. */
export const compileThemes = ({ themes }: ThemeFile): Theme[] =>
  themes.map((t) => ({ name: t.name, implication: t.call_implication, re: new RegExp(t.cues.join('|'), 'i') }));

/** Theme names whose cues match the text. */
export const tag = (themes: Theme[], text: string) => themes.filter((t) => t.re.test(clean(text))).map((t) => t.name);
