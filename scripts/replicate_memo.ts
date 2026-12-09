// Reproduce Priya's memo (Oct 2025 - Sep 2026) from the data pack, then change one thing at a time.
import { avg } from '../src/domain/stats.js';
import { callValue } from '../src/domain/value.js';
import { hasGp, type Row, type WithGp } from '../src/domain/types.js';
import { buildContainer } from '../src/container.js';

const { files, dataset, params, config } = buildContainer().cradle;

const acts: Record<string, Row[]> = {};
for (const a of files.readCsv(config.dataDir + 'activities.csv')) if (a.sold_out_id) (acts[a.sold_out_id] ??= []).push(a);
type Memo = WithGp & { group: 'called' | 'attempted' | 'left alone' };
const rows = dataset.build().filter(hasGp).filter((r) => r.date >= '2025-10-01' && r.date <= '2026-09-30').map((r) => {
  const a = acts[r.id] ?? [];
  const connected = a.some((x) => x.type === 'call' && +x.duration_s! >= 120);
  return { ...r, group: connected ? 'called' : a.length ? 'attempted' : 'left alone' } as Memo;
});
console.log('sold-outs', rows.length);
for (const g of ['called', 'attempted', 'left alone']) {
  const s = rows.filter((r) => r.group === g);
  console.log(g.padEnd(11), s.length, 'avg GP', avg(s.map((r) => r.gp30)).toFixed(2));
}
const diff = (sub: Memo[], key: (r: Memo) => string) => {
  const g: Record<string, { c: number[]; n: number[] }> = {};
  for (const r of sub) if (r.group !== 'attempted') (g[key(r)] ??= { c: [], n: [] })[r.group === 'called' ? 'c' : 'n'].push(r.gp30);
  let num = 0, w = 0;
  for (const k in g) { const x = g[k]!; if (x.c.length >= 5 && x.n.length >= 5) { num += x.c.length * (avg(x.c) - avg(x.n)); w += x.c.length; } }
  return num / w;
};
const order = [...rows].sort((a, b) => (a.priorMonthlyGp ?? 0) - (b.priorMonthlyGp ?? 0));
const dec = new Map(order.map((r, i) => [r.id, Math.floor((i / order.length) * 10)] as const));
console.log('\nA. memo method: size band only, all sold-outs         £' + diff(rows, (r) => r.sizeBand).toFixed(2));
console.log('B. + prior-GP deciles inside each band                £' + diff(rows, (r) => r.sizeBand + dec.get(r.id)).toFixed(2));
const noAr = rows.filter((r) => !r.autoReplenish);
console.log('C. B, excluding live auto-replenish deals             £' + diff(noAr, (r) => r.sizeBand + dec.get(r.id)).toFixed(2));
console.log('   (A restricted to non-auto-replenish)               £' + diff(noAr, (r) => r.sizeBand).toFixed(2));
const ar = rows.filter((r) => r.autoReplenish);
console.log('D. auto-replenish deals only, size band only          £' + diff(ar, (r) => r.sizeBand).toFixed(2), 'n', ar.length, 'called', ar.filter((r) => r.group === 'called').length);
const share = (f: (r: Memo) => boolean) => (100 * rows.filter(f).length / rows.length).toFixed(1) + '%';
console.log('\nshare of sold-outs on live schedule:', share((r) => r.autoReplenish), '| of "left alone":', (100 * rows.filter((r) => r.group === 'left alone' && r.autoReplenish).length / rows.filter((r) => r.group === 'left alone').length).toFixed(1) + '%', '| of "called":', (100 * rows.filter((r) => r.group === 'called' && r.autoReplenish).length / rows.filter((r) => r.group === 'called').length).toFixed(1) + '%');
for (const b of ['A', 'B', 'C', 'D']) { const s = rows.filter((r) => r.sizeBand === b); console.log(b, 'mean prior monthly GP called', avg(s.filter((r) => r.group === 'called').map((r) => r.priorMonthlyGp ?? 0)).toFixed(0), 'left alone', avg(s.filter((r) => r.group === 'left alone').map((r) => r.priorMonthlyGp ?? 0)).toFixed(0)); }

// What would "call more" be worth, per year, with the money model? Window = the memo's 12 months.
const f = (x: number) => '£' + Math.round(x / 1000).toLocaleString('en-GB') + 'k';
const val = (rate: number) => (r: Memo) => Math.max(0, callValue({ ...r, autoReplenish: false }, { ...params, upliftRate: rate }).net);
const idle = rows.filter((r): r is Memo & { priorMonthlyGp: number } => r.group !== 'called' && !r.autoReplenish && r.priorMonthlyGp != null);
const sum = <T>(arr: T[], g: (r: T) => number) => arr.reduce((s, r) => s + g(r), 0);
console.log('\nMemo: £11 x 600 x 52 =', f(11 * 600 * 52), 'a year, if every task gets a connected call worth £11');
console.log('Sold-outs not yet reached, not on a schedule:', idle.length, 'of', rows.length, '| worth a call (net > 0):', idle.filter((r) => val(params.upliftRate)(r) > 0).length);
console.log('Model, calling every such sold-out, net of rep time and refund risk:', f(sum(idle, val(params.upliftRateLow))), 'to', f(sum(idle, val(params.upliftRateHigh))), 'a year (central', f(sum(idle, val(params.upliftRate))) + ')');
const onSchedule = rows.filter((r) => r.autoReplenish);
console.log('Memo counts', onSchedule.length, 'sold-outs on live schedules at £11 each =', f(onSchedule.length * 11), '; measured effect there about £1 =', f(onSchedule.length * 1));

console.log('\nSensitivity of "call every sold-out not yet reached, off schedule" (£ a year, central uplift rate):');
const cases: [string, Partial<typeof params>][] = [['as modelled (£0.45/min, refunds charged)', {}], ['refunds not charged', { chargeRefundRisk: false }], ['cheaper reps (£0.20/min), refunds charged', { costPerMinute: 0.2 }], ['free reps, no refunds (gross upper bound)', { costPerMinute: 0, chargeRefundRisk: false }]];
for (const [name, over] of cases) console.log(' ', name.padEnd(46), f(sum(idle, (r) => Math.max(0, callValue({ ...r, autoReplenish: false }, { ...params, ...over }).net))));
const gross = sum(idle, (r) => params.upliftRate * r.priorMonthlyGp);
console.log('  mean prior monthly GP: called', Math.round(avg(rows.filter((r) => r.group === 'called').map((r) => r.priorMonthlyGp ?? 0))), '| not yet reached (off schedule)', Math.round(avg(idle.map((r) => r.priorMonthlyGp))), '| gross uplift on all of them', f(gross));

// Cross-check using only the memo's own per-band effects (A 17.43, B 7.95, C 3.48, D 1.86).
const memoBand: Record<string, number> = { A: 17.43, B: 7.95, C: 3.48, D: 1.86 };
const repCost = 12 * params.costPerMinute;
let gross2 = 0, calls2 = 0;
for (const b of Object.keys(memoBand)) { const n = idle.filter((r) => r.sizeBand === b).length; gross2 += n * memoBand[b]!; calls2 += n; console.log(`  band ${b}: ${n} not yet reached x £${memoBand[b]}`); }
console.log(`  memo's own band effects: gross ${f(gross2)}; minus ${calls2} calls x £${repCost.toFixed(2)} rep time = ${f(gross2 - calls2 * repCost)} (before refunds; calling only bands where it pays: ${f(Object.keys(memoBand).reduce((s, b) => s + Math.max(0, memoBand[b]! - repCost) * idle.filter((r) => r.sizeBand === b).length, 0))})`);
