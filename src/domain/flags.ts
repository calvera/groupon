export interface Hit { theme: string; quote: string | null }
export interface Flag { theme: string; quote: string; source: string; itemId: string; date: string }
export interface Labelled { id: string; merchant: string; date: string; text: string; hits: Hit[] }

const MAX_PER_THEME = 2;
const IGNORED = new Set(['buyer_remorse_refund']); // not about the merchant
// In rep notes these themes mostly capture the rep's own remark, not the merchant's behaviour.
const NOISY_IN_NOTES = new Set(['alert_fatigue_opt_out', 'link_or_trust_confusion', 'capacity_limited']);

const seen = (list: Flag[], theme: string, quote: string) => list.some((f) => f.theme === theme && f.quote === quote);

/**
 * Merchant flags from labelled texts: one per theme and text, only where the model's quote is an exact
 * substring of the source text, never a repeat of the same theme and quote. Newest first; at most MAX_PER_THEME quotes per theme and merchant.
 */
export function buildFlags(source: string, items: Labelled[]): Record<string, Flag[]> {
  const out: Record<string, Flag[]> = {};
  for (const it of [...items].sort((a, b) => (a.date < b.date ? 1 : -1)))
    for (const h of it.hits) {
      if (IGNORED.has(h.theme) || (source === 'notes' && NOISY_IN_NOTES.has(h.theme)) || !h.quote || !it.text.includes(h.quote)) continue;
      const list = (out[it.merchant] ??= []);
      if (!seen(list, h.theme, h.quote) && list.filter((f) => f.theme === h.theme).length < MAX_PER_THEME) list.push({ theme: h.theme, quote: h.quote, source, itemId: it.id, date: it.date });
    }
  return out;
}

/** Merge per-source flag maps: newest first, same per-theme cap. */
export function mergeFlags(maps: Record<string, Flag[]>[]): Record<string, Flag[]> {
  const out: Record<string, Flag[]> = {};
  for (const m of maps) for (const [mid, fl] of Object.entries(m)) (out[mid] ??= []).push(...fl);
  for (const mid in out) {
    const kept: Flag[] = [];
    for (const f of out[mid]!.sort((a, b) => (a.date < b.date ? 1 : -1)))
      if (!seen(kept, f.theme, f.quote) && kept.filter((k) => k.theme === f.theme).length < MAX_PER_THEME) kept.push(f);
    out[mid] = kept;
  }
  return out;
}
