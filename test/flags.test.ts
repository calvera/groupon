import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFlags, mergeFlags, type Labelled } from '../src/domain/flags.js';

const item = (id: string, date: string, text: string, theme: string, quote: string | null, merchant = 'M1'): Labelled =>
  ({ id, merchant, date, text, hits: [{ theme, quote }] });

test('a flag needs a quote that is verbatim in the text', () => {
  const f = buildFlags('refunds', [item('1', '2026-01-01', 'no slots at all', 'oversold_no_availability', 'no slots'), item('2', '2026-01-02', 'abc', 'oversold_no_availability', 'made up'), item('3', '2026-01-03', 'abc', 'oversold_no_availability', null)]);
  assert.deepEqual(f.M1!.map((x) => x.itemId), ['1']);
});

test('the same theme and quote is not shown twice, newest first', () => {
  const f = buildFlags('notes', [item('1', '2026-01-01', 'bundle idea', 'new_or_changed_deal', 'bundle idea'), item('2', '2026-02-01', 'bundle idea', 'new_or_changed_deal', 'bundle idea')]);
  assert.deepEqual(f.M1!.map((x) => x.itemId), ['2']);
});

test('noisy themes are dropped for rep notes but kept for other sources', () => {
  const n = buildFlags('notes', [item('1', '2026-01-01', 'full. leave.', 'capacity_limited', 'full.')]);
  const r = buildFlags('reviews', [item('2', '2026-01-01', 'full. leave.', 'capacity_limited', 'full.')]);
  assert.equal(n.M1, undefined);
  assert.equal(r.M1!.length, 1);
});

test('merging sources keeps newest, de-duplicates and caps per theme', () => {
  const a = buildFlags('notes', [item('1', '2026-01-01', 'bundle idea', 'new_or_changed_deal', 'bundle idea')]);
  const b = buildFlags('refunds', [item('2', '2026-03-01', 'bundle idea', 'new_or_changed_deal', 'bundle idea'), item('3', '2026-02-01', 'x one', 'new_or_changed_deal', 'x one'), item('4', '2026-01-15', 'y two', 'new_or_changed_deal', 'y two')]);
  const m = mergeFlags([a, b]);
  assert.deepEqual(m.M1!.map((x) => x.itemId), ['2', '3']);
});

test('the ignored refund-remorse theme never becomes a flag', () => {
  assert.equal(buildFlags('refunds', [item('1', '2026-01-01', 'changed my mind', 'buyer_remorse_refund', 'changed my mind')]).M1, undefined);
});
