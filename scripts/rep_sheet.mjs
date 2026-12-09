// Sheet for a rep who knows these merchants: our advice vs their gut. Writes out/rep_check.csv.
import { writeFileSync } from 'node:fs';
import { buildCards } from '../src/today.js';

const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
const cards = buildCards();
const head = ['merchant', 'category', 'our_advice', 'headline', 'why', 'net_value_mid_gbp', 'merchant_reply_quote', 'rep_would_you_call (yes/no/maybe)', 'rep_why'];
const lines = cards.map((c) => [c.merchant, c.category, c.action, c.headline, c.why, c.action === 'call' ? Math.round(c.value.mid) : '', c.quote, '', ''].map(q).join(','));
writeFileSync('out/rep_check.csv', [head.join(','), ...lines].join('\n') + '\n');
console.log(`${cards.length} rows -> out/rep_check.csv`);
