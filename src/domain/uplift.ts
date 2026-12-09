import { avg } from './stats.js';

export interface UpliftRow { priorMonthlyGp: number | null; called: boolean; gp30: number | null }

/**
 * Call-attempt uplift in £ GP over 30 days: difference of called vs uncalled means within
 * prior-GP deciles (optionally crossed with extraStrata(row)), weighted by called count. Rows need gp30, priorMonthlyGp, called.
 */
export function uplift<T extends UpliftRow>(sub: T[], minCell = 5, extraStrata: (r: T) => string = () => ''): number {
  const order = sub.map((r, i) => [r.priorMonthlyGp ?? 0, i] as const).sort((a, b) => a[0] - b[0]);
  const decile = new Array<number>(sub.length);
  order.forEach(([, i], rank) => { decile[i] = Math.min(9, Math.floor((rank / sub.length) * 10)); });
  const g: Record<string, { c: number[]; n: number[] }> = {};
  sub.forEach((r, i) => { (g[decile[i] + extraStrata(r)] ??= { c: [], n: [] })[r.called ? 'c' : 'n'].push(r.gp30 ?? 0); });
  let num = 0, w = 0;
  for (const k in g) {
    if (g[k].c.length < minCell || g[k].n.length < minCell) continue;
    num += g[k].c.length * (avg(g[k].c) - avg(g[k].n));
    w += g[k].c.length;
  }
  return w ? num / w : NaN;
}

/** Bootstrap [5th, 95th] percentile of f over resamples of sub. */
export function bootstrap<T>(sub: T[], f: (s: T[]) => number, B = 300, seed = 7): [number, number] {
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const x: number[] = [];
  for (let i = 0; i < B; i++) x.push(f(sub.map(() => sub[Math.floor(rnd() * sub.length)])));
  const ok = x.filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
  return [ok[Math.floor(ok.length * 0.05)], ok[Math.floor(ok.length * 0.95)]];
}
