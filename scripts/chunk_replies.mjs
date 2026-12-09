// Split all merchant alert replies into chunks for AI labelling.
import { readCsv } from '../src/csv.js';
import { clean } from '../src/themes.js';
import { writeFileSync } from 'node:fs';
const rows = readCsv('data/deal_alert_replies.csv').map((r) => ({ id: r.reply_id, text: clean(r.text) }));
const N = 4, size = Math.ceil(rows.length / N);
for (let i = 0; i < N; i++) writeFileSync(`out/replies_${i + 1}.json`, JSON.stringify(rows.slice(i * size, (i + 1) * size)));
console.log(rows.length, size);
