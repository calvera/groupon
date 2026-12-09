import test from 'node:test';
import assert from 'node:assert/strict';
import { arm } from '../src/domain/holdout.js';

test('same deal, same arm', () => assert.equal(arm('D10001-1'), arm('D10001-1')));
test('share is close to the requested 20%', () => {
  const n = 20000, h = Array.from({ length: n }, (_, i) => arm(`D${10000 + i}-${i % 5}`)).filter((a) => a === 'holdout').length;
  assert.ok(Math.abs(h / n - 0.2) < 0.01, `holdout share ${h / n}`);
});
test('a different salt reshuffles', () => {
  const ids = Array.from({ length: 500 }, (_, i) => `D${i}-1`);
  assert.ok(ids.some((d) => arm(d, 0.5, 'a') !== arm(d, 0.5, 'b')));
});
test('zero holdout puts everything in suppress', () => assert.equal(arm('D1-1', 0), 'suppress'));
