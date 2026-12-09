import { clean } from '../domain/themes.js';
import { key } from '../domain/guard.js';
import { textCache } from '../domain/labelCache.js';
import type { Reply, SoldOut } from '../domain/types.js';
import type { Cradle } from '../container.js';

export type Labels = Record<string, string[]>;

export interface Replies {
  /** All bulk AI labels merged: {reply_id: [themes]}. */
  loadLabels(): Labels;
  /**
   * Attach each reply to the sold-out it answers: the merchant's most recent sold-out alert
   * in the 10 days before the reply. Alerts go out on the sold-out date, so deal_id + date match exactly.
   * Returns {sold_out_id: reply} (latest reply wins). An unlabelled reply takes the labels of an identical normalized text.
   */
  bySoldOut(sold: SoldOut[], labels: Labels): Record<string, Reply>;
}

export const makeReplies = ({ files, config }: Pick<Cradle, 'files' | 'config'>): Replies => ({
  loadLabels() {
    const L: Labels = {};
    for (let c = 1; files.exists(`${config.outDir}reply_labels_${c}.json`); c++) Object.assign(L, files.readJson(`${config.outDir}reply_labels_${c}.json`));
    return L;
  },

  bySoldOut(sold, labels) {
    const replies = files.readCsv(config.dataDir + 'deal_alert_replies.csv');
    const byText = textCache(replies, labels);
    const sends: Record<string, ReturnType<typeof files.readCsv>> = {};
    for (const s of files.readCsv(config.dataDir + 'deal_alert_sends.csv')) if (s.alert_type === 'sold_out') (sends[s.merchant_id!] ??= []).push(s);
    const soldIdx = new Map(sold.map((s) => [s.dealId + '|' + s.date, s]));
    const out: Record<string, Reply> = {};
    for (const r of replies) {
      const day = r.received_at!.slice(0, 10), t = Date.parse(day);
      const cand = (sends[r.merchant_id!] ?? []).filter((s) => { const d = (t - Date.parse(s.sent_date!)) / 864e5; return d >= 0 && d <= 10; })
        .sort((a, b) => (a.sent_date! < b.sent_date! ? 1 : -1));
      for (const s of cand) {
        const so = soldIdx.get(s.deal_id + '|' + s.sent_date);
        if (so) { out[so.id] = { replyId: r.reply_id!, receivedAt: r.received_at!, text: clean(r.text!), themes: labels[r.reply_id!] ?? byText[key(r.text!)] ?? [] }; break; }
      }
    }
    return out;
  },
});
