// Seeded stratified sample of free text for AI theme discovery (A) and blind validation (B).
import type { Row } from '../src/domain/types.js';
import { buildContainer } from '../src/container.js';

const { files, config } = buildContainer().cradle;
const readCsv = (name: string): Row[] => files.readCsv(config.dataDir + name);

let s = 12345;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const shuffle = <T>(a: T[]) => a.map((x) => [rnd(), x] as [number, T]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const fix = (t: string) => t.replace(/â€™/g, "'").replace(/â€“/g, '-').replace(/\s+/g, ' ').trim();

const src = {
  reply: readCsv('deal_alert_replies.csv').map((r) => ({ id: r.reply_id!, merchant: r.merchant_id!, text: fix(r.text!) })),
  note: readCsv('rep_notes.csv').filter((r) => /sold|sell|cap|restock|top.?up/i.test(r.text!)).map((r) => ({ id: r.note_id!, merchant: r.merchant_id!, text: fix(r.text!) })),
  review: readCsv('reviews.csv').filter((r) => +r.rating! <= 3).map((r) => ({ id: r.review_id!, merchant: r.merchant_id!, text: fix(r.text!) })),
  refund: readCsv('refunds.csv').map((r) => ({ id: r.refund_id!, merchant: r.merchant_id!, text: fix(r.reason_text!) })),
};
const n: Record<string, [number, number]> = { reply: [120, 80], note: [120, 80], review: [60, 40], refund: [60, 40] };
const A: object[] = [], B: object[] = [];
for (const [k, rows] of Object.entries(src)) {
  const sh = shuffle(rows);
  A.push(...sh.slice(0, n[k]![0]).map((r) => ({ source: k, ...r })));
  B.push(...sh.slice(n[k]![0], n[k]![0] + n[k]![1]).map((r) => ({ source: k, ...r })));
}
files.write(config.outDir + 'sample_A.json', JSON.stringify(A, null, 1));
files.write(config.outDir + 'sample_B.json', JSON.stringify(B, null, 1));
console.log(A.length, B.length, Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.length])));
