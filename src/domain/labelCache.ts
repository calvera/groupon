import { key, injectionHits } from './guard.js';
import type { Row } from './types.js';

/** Labels by normalized text, from labelled replies that pass the injection check: {key: [themes]}. */
export function textCache(replies: Row[], labels: Record<string, string[]>): Record<string, string[] | null> {
  const c: Record<string, string[] | null> = {};
  for (const r of replies) if (labels[r.reply_id!] && !injectionHits(r.text!).length) c[key(r.text!)] ??= labels[r.reply_id!]!;
  return c;
}
