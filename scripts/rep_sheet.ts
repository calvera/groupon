// Sheet for a rep who knows these merchants: our advice vs their gut.
// Usage: npx tsx scripts/rep_sheet.ts                 today's list -> out/rep_check.csv
//        npx tsx scripts/rep_sheet.ts R12 [since]     that rep's still-open sold-outs since a date (default 2026-10-01) -> out/rep_check_R12.csv
import type { Row } from '../src/domain/types.js';
import { buildContainer } from '../src/container.js';

const { files, cards: cardService, config } = buildContainer().cradle;

const [rep, since = '2026-10-01'] = process.argv.slice(2);

/** Open sold-outs of one rep's merchants, shaped like a row of today's routing file. */
function tasksFor(repId: string): Row[] {
  const merchants = Object.fromEntries(files.readCsv(config.dataDir + 'merchants.csv').filter((m) => m.rep_id === repId).map((m) => [m.merchant_id!, m]));
  const noAnswer: Record<string, number> = {};
  for (const a of files.readCsv(config.dataDir + 'activities.csv')) if (a.sold_out_id && a.subject === 'No answer') noAnswer[a.sold_out_id] = (noAnswer[a.sold_out_id] ?? 0) + 1;
  return files.readCsv(config.dataDir + 'sold_out_deals.csv')
    .filter((s) => merchants[s.merchant_id!] && s.sold_out_date! >= since && !s.restocked_date)
    .map((s) => {
      const m = merchants[s.merchant_id!]!;
      return { task_id: s.sold_out_id!, merchant_id: m.merchant_id!, merchant_name: m.merchant_name!, deal_id: s.deal_id!, category: m.category!, size_band: m.size_band!, sold_out_date: s.sold_out_date!, callback_promised: '0', do_not_contact: m.do_not_contact!, failed_attempts: String(noAnswer[s.sold_out_id!] ?? 0) };
    });
}

const q = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
const cards = rep ? cardService.build(tasksFor(rep)) : cardService.build();
const out = rep ? `${config.outDir}rep_check_${rep}.csv` : `${config.outDir}rep_check.csv`;
const head = ['merchant', 'category', 'our_advice', 'headline', 'why', 'net_value_mid_gbp', 'merchant_reply_quote', 'rep_would_you_call (yes/no/maybe)', 'rep_why'];
const lines = cards.map((c) => [c.merchant, c.category, c.action, c.headline, c.why, c.action === 'call' ? Math.round(c.value.mid) : '', c.quote, '', ''].map(q).join(','));
files.write(out, [head.join(','), ...lines].join('\n') + '\n');
console.log(`${cards.length} rows -> ${out}`);
