import { avg } from './dataset.js';

/**
 * Call-attempt uplift in £ GP over 30 days: difference of called vs uncalled means within
 * prior-GP deciles (optionally crossed with extraStrata(row)), weighted by called count. Rows need gp30, priorMonthlyGp, called.
 */
export function uplift(sub, minCell = 5, extraStrata = () => '') {
  const order = sub.map((r, i) => [r.priorMonthlyGp, i]).sort((a, b) => a[0] - b[0]);
  const decile = new Array(sub.length);
  order.forEach(([, i], rank) => { decile[i] = Math.min(9, Math.floor((rank / sub.length) * 10)); });
  const g = {};
  sub.forEach((r, i) => { (g[decile[i] + extraStrata(r)] ??= { c: [], n: [] })[r.called ? 'c' : 'n'].push(r.gp30); });
  let num = 0, w = 0;
  for (const k in g) {
    if (g[k].c.length < minCell || g[k].n.length < minCell) continue;
    num += g[k].c.length * (avg(g[k].c) - avg(g[k].n));
    w += g[k].c.length;
  }
  return w ? num / w : NaN;
}

/** Bootstrap [5th, 95th] percentile of f over resamples of sub. */
export function bootstrap(sub, f, B = 300, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const x = [];
  for (let i = 0; i < B; i++) x.push(f(sub.map(() => sub[Math.floor(rnd() * sub.length)])));
  const ok = x.filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
  return [ok[Math.floor(ok.length * 0.05)], ok[Math.floor(ok.length * 0.95)]];
}
