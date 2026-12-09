// Seeded stratified sample of free text for AI theme discovery (A) and blind validation (B).
import { readCsv } from '../src/csv.js';
import { writeFileSync } from 'node:fs';

let s = 12345;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const shuffle = (a) => a.map((x) => [rnd(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const fix = (t) => t.replace(/â€™/g, "'").replace(/â€“/g, '-').replace(/\s+/g, ' ').trim();

const src = {
  reply: readCsv('data/deal_alert_replies.csv').map((r) => ({ id: r.reply_id, merchant: r.merchant_id, text: fix(r.text) })),
  note: readCsv('data/rep_notes.csv').filter((r) => /sold|sell|cap|restock|top.?up/i.test(r.text)).map((r) => ({ id: r.note_id, merchant: r.merchant_id, text: fix(r.text) })),
  review: readCsv('data/reviews.csv').filter((r) => +r.rating <= 3).map((r) => ({ id: r.review_id, merchant: r.merchant_id, text: fix(r.text) })),
  refund: readCsv('data/refunds.csv').map((r) => ({ id: r.refund_id, merchant: r.merchant_id, text: fix(r.reason_text) })),
};
const n = { reply: [120, 80], note: [120, 80], review: [60, 40], refund: [60, 40] };
const A = [], B = [];
for (const [k, rows] of Object.entries(src)) {
  const sh = shuffle(rows);
  A.push(...sh.slice(0, n[k][0]).map((r) => ({ source: k, ...r })));
  B.push(...sh.slice(n[k][0], n[k][0] + n[k][1]).map((r) => ({ source: k, ...r })));
}
writeFileSync('out/sample_A.json', JSON.stringify(A, null, 1));
writeFileSync('out/sample_B.json', JSON.stringify(B, null, 1));
console.log(A.length, B.length, Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.length])));
