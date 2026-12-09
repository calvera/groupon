import { readCsv } from './csv.js';

const DAY = 864e5;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export { avg };

/** Sold-outs joined to merchant, call activity, auto-replenish cover and prior GP. */
export function buildDataset(dir = 'data/') {
  const so = readCsv(dir + 'sold_out_deals.csv');
  const merchants = Object.fromEntries(readCsv(dir + 'merchants.csv').map((r) => [r.merchant_id, r]));
  const months = readCsv(dir + 'merchant_months.csv');
  const byMonth = new Map(months.map((r) => [r.merchant_id + r.month, r]));
  const history = {};
  for (const r of months) (history[r.merchant_id] ??= []).push(r);
  for (const k in history) history[k].sort((a, b) => (a.month < b.month ? 1 : -1));

  const acts = {};
  for (const a of readCsv(dir + 'activities.csv')) if (a.sold_out_id) (acts[a.sold_out_id] ??= []).push(a);
  const schedules = {};
  for (const s of readCsv(dir + 'auto_replenish_schedules.csv')) (schedules[s.deal_id] ??= []).push(s);

  const priorGp = (mid, date) => {
    const mo = date.slice(0, 7);
    const h = (history[mid] ?? []).filter((r) => r.month < mo).slice(0, 3);
    return h.length ? avg(h.map((r) => +r.gp_gbp)) : null;
  };
  const autoReplenish = (r) =>
    (schedules[r.deal_id] ?? []).some((s) => s.start_date <= r.sold_out_date && (!s.end_date || s.end_date >= r.sold_out_date));
  const monthAt = (mid, date, days) => byMonth.get(mid + new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 7));

  return so.map((r) => {
    const a = acts[r.sold_out_id] ?? [];
    const calls = a.filter((x) => x.type === 'call' && x.subject !== 'Deal Alert sent').map((x) => x.subject); // 'Deal Alert sent' is an automated alert logged as a call
    const m = merchants[r.merchant_id];
    const outcome = calls.includes('Restock call - cap raised') ? 'raised' : calls.includes('Restock call - no change') ? 'nochange' : calls.length ? 'noanswer' : 'nocall';
    return {
      id: r.sold_out_id, dealId: r.deal_id, merchantId: r.merchant_id, date: r.sold_out_date,
      cap: +r.cap, newCap: r.new_cap ? +r.new_cap : null, restocked: !!r.restocked_date,
      gp30: r.gp_30d_after_gbp === '' ? null : +r.gp_30d_after_gbp,
      called: calls.length > 0, outcome, sizeBand: m.size_band, category: m.category, repId: m.rep_id,
      priorMonthlyGp: priorGp(r.merchant_id, r.sold_out_date), autoReplenish: autoReplenish(r),
      before: monthAt(r.merchant_id, r.sold_out_date, -35), after: monthAt(r.merchant_id, r.sold_out_date, 35),
    };
  });
}
