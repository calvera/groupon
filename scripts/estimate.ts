// Estimate the money-model parameters from history, with a bootstrap range. Writes out/params.json.
import { hasGp, isMeasured, type Row } from '../src/domain/types.js';
import { avg } from '../src/domain/stats.js';
import { uplift, bootstrap } from '../src/domain/uplift.js';
import { buildContainer } from '../src/container.js';

const { files, dataset, config } = buildContainer().cradle;
const rows = dataset.build();
const boot = <T>(sub: T[], f: (s: T[]) => number) => bootstrap(sub, f, 200);
const fineUplift = (sub: typeof rows) => uplift(sub, 5, (r) => r.category + r.sizeBand);

const base = rows.filter(isMeasured).filter((r) => !r.autoReplenish);
const feb = base.filter((r) => r.date.startsWith('2026-02'));
const other = base.filter((r) => !r.date.startsWith('2026-02'));
const meanPg = avg(base.map((r) => r.priorMonthlyGp));
const all = uplift(base), febU = uplift(feb), otherU = uplift(other);
const [lo, hi] = boot(base, (x) => uplift(x));
const [fineLo] = boot(base, fineUplift);
console.log('finer adjustment (decile x category x size):', fineUplift(base).toFixed(2), 'lower end', fineLo.toFixed(2));
console.log({ all, febU, otherU, ci90: [lo, hi], meanPg, rate: all / meanPg, rateFeb: febU / meanPg });

const ar = rows.filter(hasGp).filter((r) => r.autoReplenish);
const arEffect = avg(ar.filter((r) => r.called).map((r) => r.gp30)) - avg(ar.filter((r) => !r.called).map((r) => r.gp30));
console.log('auto-replenish (any creator) raw called-minus-uncalled GP', arEffect.toFixed(2), 'n', ar.length);

// What the routing change touches: deals on a live merchant_ops schedule (bulk excluded). Same join as the dataset's autoReplenish.
// Adjusted for prior GP like the main estimate; per call attempt, all history. Read by headline.ts.
const opsSchedules: Record<string, Row[]> = {};
for (const s of files.readCsv(config.dataDir + 'auto_replenish_schedules.csv')) if (s.created_by === 'merchant_ops') (opsSchedules[s.deal_id!] ??= []).push(s);
const onOpsSchedule = (r: (typeof rows)[number]) =>
  (opsSchedules[r.dealId] ?? []).some((s) => s.start_date! <= r.date && (!s.end_date || s.end_date >= r.date));
const ops = rows.filter(isMeasured).filter(onOpsSchedule);
const opsEffect = uplift(ops), opsRange = boot(ops, (x) => uplift(x));
console.log('merchant_ops-schedule deals: adjusted call uplift', opsEffect.toFixed(2), '90% range', opsRange.map((x) => x.toFixed(2)), 'n', ops.length);
files.write(config.outDir + 'schedule_effect.json', JSON.stringify({
  basis: 'merchant_ops schedules only, prior-GP-adjusted, per call attempt, all history', n: ops.length,
  uplift: +opsEffect.toFixed(2), range90: opsRange.map((x) => +x.toFixed(2)),
}, null, 1));

// Refund risk: refunds after (vs before) a restock above 1.5x the cap, relative to smaller raises.
// The 30-day GP is already net of refunds landing inside 30 days (Priya), so that part is taken out of the charge.
const refundsByMerchant: Record<string, Row[]> = {};
for (const x of files.readCsv(config.dataDir + 'refunds.csv')) (refundsByMerchant[x.merchant_id!] ??= []).push(x);
const refundsIn = (r: (typeof rows)[number], from: number, to: number) => (refundsByMerchant[r.merchantId] ?? [])
  .filter((x) => { const d = (Date.parse(x.created_at!.slice(0, 10)) - Date.parse(r.date)) / 864e5; return d > from && d <= to; })
  .reduce((t, x) => t + +x.amount_gbp!, 0);
const rf: Record<string, number> = {};
for (const s of ['A', 'B', 'C', 'D']) {
  const x = rows.filter((r) => r.restocked && r.before && r.after && r.sizeBand === s);
  const big = x.filter((r) => r.newCap! / r.cap >= 1.5), small = x.filter((r) => r.newCap! / r.cap < 1.5);
  const excess = (d: (r: (typeof rows)[number]) => number) => avg(big.map(d)) - avg(small.map(d));
  const month = excess((r) => +r.after!.refunds_gbp! - +r.before!.refunds_gbp!);
  const inWindow = excess((r) => refundsIn(r, 0, 30) - refundsIn(r, -30, 0));
  rf[s] = Math.max(0, month - Math.max(0, inWindow));
}
const called = rows.filter((r) => r.called);
const pBigRaise = Object.fromEntries(['A', 'B', 'C', 'D'].map((b) => {
  const c = called.filter((r) => r.sizeBand === b);
  return [b, +(c.filter((r) => r.outcome === 'raised' && r.newCap! / r.cap >= 1.5).length / c.length).toFixed(3)];
}));
console.log({ excessRefunds: rf, pBigRaise });

files.write(config.outDir + 'params.json', JSON.stringify({
  upliftRate: +(all / meanPg).toFixed(4), upliftRateRange90: [lo / meanPg, hi / meanPg].map((x) => +x.toFixed(4)),
  upliftRateFebCheck: +(febU / meanPg).toFixed(4),
  upliftRateLow: +(fineLo / meanPg).toFixed(4), upliftRateHigh: +(hi / meanPg).toFixed(4), pBigRaise,
  excessRefunds: Object.fromEntries(Object.entries(rf).map(([k, v]) => [k, Math.round(v)])), minutes: 12, costPerMinute: 0.45,
}, null, 1));
