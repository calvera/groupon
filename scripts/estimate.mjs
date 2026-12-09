// Estimate the money-model parameters from history, with a bootstrap range. Writes out/params.json.
import { writeFileSync } from 'node:fs';
import { readCsv } from '../src/csv.js';
import { buildDataset, avg } from '../src/dataset.js';

const rows = buildDataset();

import { uplift, bootstrap } from '../src/uplift.js';
const boot = (sub, f) => bootstrap(sub, f, 200);
const fineUplift = (sub) => uplift(sub, 5, (r) => r.category + r.sizeBand);

const base = rows.filter((r) => r.gp30 != null && r.priorMonthlyGp != null && !r.autoReplenish);
const feb = base.filter((r) => r.date.startsWith('2026-02'));
const other = base.filter((r) => !r.date.startsWith('2026-02'));
const meanPg = avg(base.map((r) => r.priorMonthlyGp));
const all = uplift(base), febU = uplift(feb), otherU = uplift(other);
const [lo, hi] = boot(base, (x) => uplift(x));
const [fineLo] = boot(base, fineUplift);
console.log('finer adjustment (decile x category x size):', fineUplift(base).toFixed(2), 'lower end', fineLo.toFixed(2));
console.log({ all, febU, otherU, ci90: [lo, hi], meanPg, rate: all / meanPg, rateFeb: febU / meanPg });

const ar = rows.filter((r) => r.gp30 != null && r.autoReplenish);
const arEffect = avg(ar.filter((r) => r.called).map((r) => r.gp30)) - avg(ar.filter((r) => !r.called).map((r) => r.gp30));
console.log('auto-replenish raw called-minus-uncalled GP', arEffect.toFixed(2), 'n', ar.length);

// Refund risk: refunds after (vs before) a restock above 1.5x the cap, relative to smaller raises.
// The 30-day GP is already net of refunds landing inside 30 days (Priya), so that part is taken out of the charge.
const refundsByMerchant = {};
for (const x of readCsv('data/refunds.csv')) (refundsByMerchant[x.merchant_id] ??= []).push(x);
const refundsIn = (r, from, to) => (refundsByMerchant[r.merchantId] ?? [])
  .filter((x) => { const d = (Date.parse(x.created_at.slice(0, 10)) - Date.parse(r.date)) / 864e5; return d > from && d <= to; })
  .reduce((t, x) => t + +x.amount_gbp, 0);
const rf = {};
for (const s of ['A', 'B', 'C', 'D']) {
  const x = rows.filter((r) => r.restocked && r.before && r.after && r.sizeBand === s);
  const big = x.filter((r) => r.newCap / r.cap >= 1.5), small = x.filter((r) => r.newCap / r.cap < 1.5);
  const excess = (d) => avg(big.map(d)) - avg(small.map(d));
  const month = excess((r) => +r.after.refunds_gbp - +r.before.refunds_gbp);
  const inWindow = excess((r) => refundsIn(r, 0, 30) - refundsIn(r, -30, 0));
  rf[s] = Math.max(0, month - Math.max(0, inWindow));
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
  upliftRateLow: +(fineLo / meanPg).toFixed(4), upliftRateHigh: +(hi / meanPg).toFixed(4), pBigRaise,
  excessRefunds: Object.fromEntries(Object.entries(rf).map(([k, v]) => [k, Math.round(v)])), minutes: 12, costPerMinute: 0.45,
}, null, 1));
