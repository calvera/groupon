import { readFileSync, existsSync } from 'node:fs';
import { readCsv } from './csv.js';
import { clean } from './themes.js';

/** All bulk AI labels merged: {reply_id: [themes]}. */
export function loadReplyLabels(dir = 'out/') {
  const L = {};
  for (let c = 1; existsSync(`${dir}reply_labels_${c}.json`); c++) Object.assign(L, JSON.parse(readFileSync(`${dir}reply_labels_${c}.json`)));
  return L;
}

/**
 * Attach each reply to the sold-out it answers: the merchant's most recent sold-out alert
 * in the 10 days before the reply. Alerts go out on the sold-out date, so deal_id + date match exactly.
 * Returns {sold_out_id: {replyId, text, themes}} (latest reply wins).
 */
export function replyBySoldOut(sold, labels, dir = 'data/') {
  const sends = {};
  for (const s of readCsv(dir + 'deal_alert_sends.csv')) if (s.alert_type === 'sold_out') (sends[s.merchant_id] ??= []).push(s);
  const soldIdx = new Map(sold.map((s) => [s.dealId + '|' + s.date, s]));
  const out = {};
  for (const r of readCsv(dir + 'deal_alert_replies.csv')) {
    const day = r.received_at.slice(0, 10), t = Date.parse(day);
    const cand = (sends[r.merchant_id] ?? []).filter((s) => { const d = (t - Date.parse(s.sent_date)) / 864e5; return d >= 0 && d <= 10; })
      .sort((a, b) => (a.sent_date < b.sent_date ? 1 : -1));
    for (const s of cand) {
      const so = soldIdx.get(s.deal_id + '|' + s.sent_date);
      if (so) { out[so.id] = { replyId: r.reply_id, receivedAt: r.received_at, text: clean(r.text), themes: labels[r.reply_id] ?? [] }; break; }
    }
  }
  return out;
}
