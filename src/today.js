import { readFileSync } from 'node:fs';
import { readCsv } from './csv.js';
import { buildDataset } from './dataset.js';
import { loadReplyLabels, replyBySoldOut } from './replies.js';
import { recommend } from './recommend.js';
import { DEFAULT_PARAMS } from './value.js';

const ORDER = { call: 0, other: 1, skip: 2 };

/** Cards for today's sold-outs (routing input file), each with an action, reason, £ range and merchant quote. */
export function buildCards(file = 'routing/input/todays_soldouts.csv') {
  const today = readCsv(file);
  const rows = buildDataset();
  const byKey = new Map(rows.map((r) => [r.dealId + '|' + r.date, r]));
  const replies = replyBySoldOut(rows, loadReplyLabels());
  const schedules = Object.fromEntries(readCsv('data/auto_replenish_schedules.csv').filter((s) => !s.end_date || s.end_date >= '2026-10-27').map((s) => [s.deal_id, s]));
  let params = DEFAULT_PARAMS;
  try { params = { ...DEFAULT_PARAMS, ...JSON.parse(readFileSync('out/params.json')) }; } catch { /* use defaults */ }

  return today.map((t) => {
    const r = byKey.get(t.deal_id + '|' + t.sold_out_date);
    const sch = schedules[t.deal_id];
    const live = sch && sch.created_by === 'merchant_ops' && sch.start_date <= t.sold_out_date;
    const s = {
      callbackPromised: t.callback_promised === '1', doNotContact: t.do_not_contact === '1', failedAttempts: +t.failed_attempts,
      autoReplenish: !!live, cadence: sch?.cadence, priorMonthlyGp: r?.priorMonthlyGp ?? 0, sizeBand: t.size_band, reply: r && replies[r.id],
    };
    return { taskId: t.task_id, merchant: t.merchant_name, merchantId: t.merchant_id, dealId: t.deal_id, category: t.category, soldOut: t.sold_out_date, cap: r?.cap, ...recommend(s, params) };
  }).sort((a, b) => ORDER[a.action] - ORDER[b.action] || b.value.mid - a.value.mid);
}
