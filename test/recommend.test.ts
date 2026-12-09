import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend, type Situation } from '../src/domain/recommend.js';
import { DEFAULT_PARAMS } from '../src/domain/value.js';

const base = { callbackPromised: false, doNotContact: false, failedAttempts: 0, autoReplenish: false, priorMonthlyGp: 400, sizeBand: 'B' };
const act = (o: Partial<Situation>) => recommend({ ...base, ...o }).action;

test('do-not-contact beats everything', () => assert.equal(act({ doNotContact: true, callbackPromised: true }), 'skip'));
test('promised callback is a call even on an auto-replenished deal', () => assert.equal(act({ callbackPromised: true, autoReplenish: true }), 'call'));
test('three failed attempts pauses', () => assert.equal(act({ failedAttempts: 3 }), 'other'));
test('auto-replenished deal: skip', () => assert.equal(act({ autoReplenish: true, priorMonthlyGp: 5000 }), 'skip'));
test('small merchant: skip, and says why in £', () => {
  const r = recommend({ ...base, priorMonthlyGp: 50 });
  assert.equal(r.action, 'skip');
  assert.match(r.why, /£5 of rep time/);
});
test('worthwhile merchant: call, with a £ range low <= mid <= high', () => {
  const r = recommend(base);
  assert.equal(r.action, 'call');
  assert.ok(r.value.low <= r.value.mid && r.value.mid <= r.value.high);
});
test('away merchant: other', () => assert.equal(act({ reply: { text: 'out of office', themes: ['unreachable_try_later'] } }), 'other'));
test('deal-change reply on a small merchant is still a call, and the quote is carried', () => {
  const r = recommend({ ...base, priorMonthlyGp: 30, reply: { text: 'can we change the price', themes: ['new_or_changed_deal'] } });
  assert.equal(r.action, 'call');
  assert.equal(r.quote, 'can we change the price');
});
test('large size-A merchant gets the refund warning', () => assert.match(recommend({ ...base, sizeBand: 'A', priorMonthlyGp: 2000 }).why, /1\.5x/));
test('refund risk can turn a mid-size A merchant into a skip', () => assert.equal(act({ sizeBand: 'A', priorMonthlyGp: 300 }), 'skip'));
test('break-even is stable under the default params', () => {
  assert.equal(act({ priorMonthlyGp: 160 }), 'skip');
  assert.equal(act({ priorMonthlyGp: 190 }), 'call');
});

test('do-not-contact merchant who asks for a raise: flag to Ops, never a call', () => {
  const r = recommend({ ...base, doNotContact: true, reply: { text: 'Increase it please', themes: ['willing_to_raise'] } });
  assert.equal(r.action, 'other');
  assert.match(r.why, /Ops/);
});
