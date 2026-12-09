// Estimate the money-model parameters from history, with a bootstrap range. Writes out/params.json.
import { writeFileSync } from 'node:fs';
import { buildDataset, avg } from '../src/dataset.js';

const rows = buildDataset();
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** Call-attempt uplift in £, adjusted by prior-GP decile (non-auto-replenished only). */
function uplift(sub) {
  const sorted = sub.map((r) => r.priorMonthlyGp).sort((a, b) => a - b);
  const dec = (r) => Math.min(9, Math.floor((sorted.findIndex((v) => v >= r.priorMonthlyGp) / sorted.length) * 10));
  const g = {};
  for (const r of sub) (g[dec(r)] ??= { c: [], n: [] })[r.called ? 'c' : 'n'].push(r.gp30);
  let num = 0, w = 0;
  for (const k in g) {
    if (g[k].c.length < 5 || g[k].n.length < 5) continue;
    num += g[k].c.length * (avg(g[k].c) - avg(g[k].n));
    w += g[k].c.length;
  }
  return num / w;
}
const boot = (sub, f, B = 200) => {
  const x = [];
  for (let i = 0; i < B; i++) x.push(f(sub.map(() => sub[Math.floor(rnd() * sub.length)])));
  x.sort((a, b) => a - b);
  return [x[Math.floor(B * 0.05)], x[Math.floor(B * 0.95)]];
};

const base = rows.filter((r) => r.gp30 != null && r.priorMonthlyGp != null && !r.autoReplenish);
const feb = base.filter((r) => r.date.startsWith('2026-02'));
const other = base.filter((r) => !r.date.startsWith('2026-02'));
const meanPg = avg(base.map((r) => r.priorMonthlyGp));
const all = uplift(base), febU = uplift(feb), otherU = uplift(other);
const [lo, hi] = boot(base, uplift);
console.log({ all, febU, otherU, ci90: [lo, hi], meanPg, rate: all / meanPg, rateFeb: febU / meanPg });

const ar = rows.filter((r) => r.gp30 != null && r.autoReplenish);
const arEffect = avg(ar.filter((r) => r.called).map((r) => r.gp30)) - avg(ar.filter((r) => !r.called).map((r) => r.gp30));
console.log('auto-replenish raw called-minus-uncalled GP', arEffect.toFixed(2), 'n', ar.length);

// Refund risk: refunds after (vs before) a restock above 1.5x the cap, relative to smaller raises.
const rf = {};
for (const s of ['A', 'B', 'C', 'D']) {
  const x = rows.filter((r) => r.restocked && r.before && r.after && r.sizeBand === s);
  const d = (r) => +r.after.refunds_gbp - +r.before.refunds_gbp;
  rf[s] = Math.max(0, avg(x.filter((r) => r.newCap / r.cap >= 1.5).map(d)) - avg(x.filter((r) => r.newCap / r.cap < 1.5).map(d)));
}
const called = rows.filter((r) => r.called);
const pBigRaise = Object.fromEntries(['A', 'B', 'C', 'D'].map((b) => {
  const c = called.filter((r) => r.sizeBand === b);
  return [b, +(c.filter((r) => r.outcome === 'raised' && r.newCap / r.cap >= 1.5).length / c.length).toFixed(3)];
}));
console.log({ excessRefunds: rf, pBigRaise });

writeFileSync('out/params.json', JSON.stringify({
  upliftRate: +(all / meanPg).toFixed(4), upliftRateRange90: [lo / meanPg, hi / meanPg].map((x) => +x.toFixed(4)),
  upliftRateFebCheck: +(febU / meanPg).toFixed(4),
  upliftRateLow: +(febU / meanPg).toFixed(4), upliftRateHigh: +(hi / meanPg).toFixed(4), pBigRaise,
  excessRefunds: Object.fromEntries(Object.entries(rf).map(([k, v]) => [k, Math.round(v)])), minutes: 12, costPerMinute: 0.45,
}, null, 1));
