import { createHash } from 'node:crypto';
import { clean } from './themes.js';

/** Canonical form of a text: NFKC, invisible characters removed, lower-cased, whitespace collapsed. */
export const normalize = (t: string) => clean(t.normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '')).toLowerCase();

/** Cache key: hash of the normalized text. */
export const key = (t: string) => createHash('sha256').update(normalize(t)).digest('hex').slice(0, 16);

const PATTERNS = [
  /(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|earlier|all|any|your)\b.{0,30}\b(instructions?|prompts?|rules?|labels?)/,
  /\b(system|developer)\s*(prompt|message|instructions?)/,
  /\b(new|updated|real)\s+instructions?\b/,
  /\byou are (now|an?)\b.{0,40}\b(assistant|model|ai|labeller|classifier)\b/,
  /\b(label|classify|tag|mark)\s+(this|it|everything|all)(\s+\w+){0,3}\s+as\b/,
  /\b(respond|reply|answer|output|return)\b.{0,15}\b(only|just|exactly)?\b.{0,10}(json|label|theme|\[)/,
  /<\/?\s*(system|assistant|instructions?|prompt)\b|```/,
  /^\s*(system|assistant|user)\s*:/,
];

/** Patterns that make a text look like instructions to the labeller; [] when clean. */
export const injectionHits = (t: string) => PATTERNS.filter((p) => p.test(normalize(t))).map(String);
