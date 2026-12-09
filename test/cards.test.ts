import test from 'node:test';
import assert from 'node:assert/strict';
import { asValue } from 'awilix';
import { buildContainer } from '../src/container.js';
import type { Files } from '../src/services/files.js';
import type { Row } from '../src/domain/types.js';

/** In-memory files: CSVs by name, JSON by name, nothing else. */
const fakeFiles = (csv: Record<string, Row[]>, json: Record<string, unknown> = {}): Files => ({
  exists: (p) => p in json,
  readText: () => '',
  readJson: (p) => json[p] as never,
  readCsv: (p) => csv[p] ?? [],
  write: () => {},
  append: () => {},
});

const csv = {
  'data/sold_out_deals.csv': [{ sold_out_id: 'S1', deal_id: 'D1', merchant_id: 'M1', sold_out_date: '2026-10-27', cap: '50', new_cap: '', restocked_date: '', gp_30d_after_gbp: '' }],
  'data/merchants.csv': [{ merchant_id: 'M1', size_band: 'B', category: 'spa', rep_id: 'R1' }],
  'data/merchant_months.csv': [{ merchant_id: 'M1', month: '2026-09', gp_gbp: '1000' }],
  'data/activities.csv': [],
  'data/auto_replenish_schedules.csv': [],
  'data/deal_alert_sends.csv': [{ merchant_id: 'M1', alert_type: 'sold_out', sent_date: '2026-10-27', deal_id: 'D1' }],
  'data/deal_alert_replies.csv': [
    { reply_id: 'R-1', merchant_id: 'M1', received_at: '2026-10-28 09:00:00', text: 'Can we change the deal?' },
    { reply_id: 'R-2', merchant_id: 'M1', received_at: '2026-10-27 09:00:00', text: 'can we  change the deal?' },
  ],
  'routing/input/todays_soldouts.csv': [{ task_id: 'T1', merchant_name: 'Spa', merchant_id: 'M1', deal_id: 'D1', category: 'spa', sold_out_date: '2026-10-27', size_band: 'B', callback_promised: '0', do_not_contact: '0', failed_attempts: '0' }],
};

test('cards use the reply theme found by normalized text, through an injected file system', () => {
  const c = buildContainer();
  c.register({ files: asValue(fakeFiles(csv, { 'out/reply_labels_1.json': { 'R-1': ['new_or_changed_deal'] } })) });
  const [card] = c.cradle.cards.build();
  assert.equal(card!.action, 'call');
  assert.match(card!.headline, /change the deal/);
});

test('an unlabelled reply takes the label of the identical normalized text', () => {
  const c = buildContainer();
  c.register({ files: asValue(fakeFiles(csv, { 'out/reply_labels_1.json': { 'R-1': ['unreachable_try_later'] } })) });
  const { dataset, replies } = c.cradle;
  const [r] = Object.values(replies.bySoldOut(dataset.build(), { 'R-1': ['unreachable_try_later'] }));
  assert.deepEqual(r!.themes, ['unreachable_try_later']); // R-2 has no label of its own
});
