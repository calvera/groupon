// Reads out the real effect of suppression: GP in the 30 days after sold-out, suppressed vs holdout deals.
// Usage: npx tsx scripts/holdout_readout.ts <start YYYY-MM-DD> [assignment.csv] [sold_out_deals.csv]
// Run on history (start in the past) it is a placebo: nobody was suppressed, so the difference should be about £0.
import { avg } from '../src/domain/stats.js';
import { buildContainer } from '../src/container.js';

const { files, config } = buildContainer().cradle;
const start = process.argv[2]!;
const assignment = files.readCsv(process.argv[3] ?? config.outDir + 'holdout_assignment.csv');
const soldFile = process.argv[4] ?? config.dataDir + 'sold_out_deals.csv';
const REP_TIME_PER_TASK = 12 * 0.45; // £; GP loss per suppressed sold-out above this means stop

const arms = new Map(assignment.map((a) => [a.deal_id!, a.arm!]));
const rows = files.readCsv(soldFile).filter((r) => r.sold_out_date! >= start && arms.has(r.deal_id!) && r.gp_30d_after_gbp !== '')
  .map((r) => ({ deal: r.deal_id!, arm: arms.get(r.deal_id!)!, gp: +r.gp_30d_after_gbp!, restocked: r.restocked_date ? 1 : 0 }));
type Obs = (typeof rows)[number];

const byDeal: Record<string, Obs[]> = {};
for (const r of rows) (byDeal[r.deal] ??= []).push(r);
const deals = Object.values(byDeal);
const diff = (ds: Obs[][], k: 'gp' | 'restocked') => {
  const flat = ds.flat(), t = flat.filter((r) => r.arm === 'suppress').map((r) => r[k]), h = flat.filter((r) => r.arm === 'holdout').map((r) => r[k]);
  return avg(t) - avg(h);
};
let s = 11;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const boot = (k: 'gp' | 'restocked', B = 400) => {
  const x: number[] = [];
  for (let i = 0; i < B; i++) x.push(diff(deals.map(() => deals[Math.floor(rnd() * deals.length)]!), k));
  x.sort((a, b) => a - b);
  return [x[Math.floor(B * 0.05)]!, x[Math.floor(B * 0.95)]!] as const;
};

const n = { suppress: rows.filter((r) => r.arm === 'suppress').length, holdout: rows.filter((r) => r.arm === 'holdout').length };
console.log(`since ${start}: ${n.suppress} suppressed-arm sold-outs, ${n.holdout} holdout sold-outs (${deals.length} deals)`);
if (Math.min(n.suppress, n.holdout) < 200) { console.log('NOT ENOUGH DATA YET (need >= 200 sold-outs per arm). Keep collecting.'); process.exit(0); }
const [lo, hi] = boot('gp'), d = diff(deals, 'gp');
const [rlo, rhi] = boot('restocked');
console.log(`GP in 30 days, suppressed minus holdout: ${d >= 0 ? '+' : ''}£${d.toFixed(2)} per sold-out (90% range £${lo.toFixed(2)} to £${hi.toFixed(2)})`);
console.log(`Restocked at all: ${(100 * diff(deals, 'restocked')).toFixed(1)} pts (90% range ${(100 * rlo).toFixed(1)} to ${(100 * rhi).toFixed(1)})`);
console.log(`Rep time freed per suppressed sold-out: £${REP_TIME_PER_TASK.toFixed(2)} (12 min)`);
console.log(lo < -REP_TIME_PER_TASK ? 'STOP: lower end of the range loses more GP than the rep time saved.'
  : hi < 0 ? 'WATCH: suppression loses some GP, but less than the rep time saved.'
  : lo > -REP_TIME_PER_TASK / 2 ? 'KEEP: no measurable GP loss; rep time saved is a net gain.' : 'KEEP COLLECTING: range still too wide to call.');
