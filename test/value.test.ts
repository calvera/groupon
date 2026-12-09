import test from 'node:test';
import assert from 'node:assert/strict';
import { callValue, worthCalling, DEFAULT_PARAMS } from '../src/domain/value.js';

const P = { ...DEFAULT_PARAMS, upliftRate: 0.05, minutes: 10, costPerMinute: 0.5, pBigRaise: { A: 0.1, B: 0.1 }, excessRefunds: { A: 100, B: 0 } };

test('net = uplift - rep time - refund risk', () => {
  const v = callValue({ priorMonthlyGp: 400, sizeBand: 'A' }, P);
  assert.equal(v.upliftGp, 20);
  assert.equal(v.repCost, 5);
  assert.equal(v.refundRisk, 10);
  assert.equal(v.net, 5);
});

test('chargeRefundRisk off leaves refund risk reported but not deducted', () => {
  assert.equal(callValue({ priorMonthlyGp: 400, sizeBand: 'A' }, { ...P, chargeRefundRisk: false }).net, 15);
});

test('auto-replenished deal has no uplift, so a call loses the rep time', () => {
  const v = callValue({ priorMonthlyGp: 5000, sizeBand: 'B', autoReplenish: true }, P);
  assert.equal(v.upliftGp, 0);
  assert.equal(v.net, -5);
  assert.equal(worthCalling(v), false);
});

test('small merchants are not worth the minutes', () => {
  assert.equal(worthCalling(callValue({ priorMonthlyGp: 40, sizeBand: 'B' }, P)), false);
});

test('unknown size band carries no refund risk', () => {
  assert.equal(callValue({ priorMonthlyGp: 0, sizeBand: 'Z' }, P).refundRisk, 0);
});
