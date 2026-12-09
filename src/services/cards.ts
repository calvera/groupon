import { recommend, type Recommendation } from '../domain/recommend.js';
import type { Flag } from '../domain/flags.js';
import type { Row } from '../domain/types.js';
import type { Cradle } from '../container.js';

const ORDER = { call: 0, other: 1, skip: 2 };
const MAX_FLAGS_SHOWN = 4;
const SCHEDULES_AS_OF = '2026-10-27'; // replies and schedules are as of this date (README)

export type Card = Recommendation & { taskId: string; merchant: string; merchantId: string; dealId: string; category: string; soldOut: string; cap: number | undefined; flags: Flag[] };

export interface Cards {
  /** Cards for today's sold-outs (routing input file by default), each with an action, reason, £ range and merchant quote. */
  build(today?: Row[]): Card[];
}

export const makeCards = ({ files, config, dataset, replies, params, flags }: Pick<Cradle, 'files' | 'config' | 'dataset' | 'replies' | 'params' | 'flags'>): Cards => ({
  build(today = files.readCsv(config.todayFile)) {
    const rows = dataset.build();
    const byKey = new Map(rows.map((r) => [r.dealId + '|' + r.date, r]));
    const answers = replies.bySoldOut(rows, replies.loadLabels());
    const schedules = Object.fromEntries(files.readCsv(config.dataDir + 'auto_replenish_schedules.csv').filter((s) => !s.end_date || s.end_date >= SCHEDULES_AS_OF).map((s) => [s.deal_id!, s]));

    return today.map((t): Card => {
      const r = byKey.get(t.deal_id + '|' + t.sold_out_date);
      const sch = schedules[t.deal_id!];
      const live = sch && sch.created_by === 'merchant_ops' && sch.start_date! <= t.sold_out_date!;
      const reply = r && answers[r.id];
      const s = {
        callbackPromised: t.callback_promised === '1', doNotContact: t.do_not_contact === '1', failedAttempts: +t.failed_attempts!,
        autoReplenish: !!live, cadence: sch?.cadence, priorMonthlyGp: r?.priorMonthlyGp ?? 0, sizeBand: t.size_band!, reply,
      };
      return { taskId: t.task_id!, merchant: t.merchant_name!, merchantId: t.merchant_id!, dealId: t.deal_id!, category: t.category!, soldOut: t.sold_out_date!, cap: r?.cap, flags: flags.forMerchant(t.merchant_id!).slice(0, MAX_FLAGS_SHOWN), ...recommend(s, params) };
    }).sort((a, b) => ORDER[a.action] - ORDER[b.action] || b.value.mid - a.value.mid);
  },
});
