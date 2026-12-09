import test from 'node:test';
import assert from 'node:assert/strict';
import { asValue } from 'awilix';
import { buildContainer } from '../src/container.js';
import type { Mark, Marks } from '../src/services/marks.js';
import type { Cards } from '../src/services/cards.js';

/** A container whose cards and marks are fakes: the app is tested with no files. */
function setup(token?: string) {
  const saved: Mark[] = [];
  const c = buildContainer({ token });
  c.register({
    cards: asValue<Cards>({ build: () => [] }),
    marks: asValue<Marks>({ add: (m) => void saved.push(m) }),
  });
  return { app: c.cradle.app, saved };
}
const post = (app: ReturnType<typeof setup>['app'], body: unknown, path = '/api/mark') =>
  app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('today returns the cards as JSON', async () => {
  const res = await setup().app.request('/api/today');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test('a valid mark is saved, with the reason trimmed and capped at 500 characters', async () => {
  const { app, saved } = setup();
  const res = await post(app, { taskId: 'T1', merchantId: 'M1', verdict: 'agree', reason: `  ${'x'.repeat(600)}  ` });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(saved.length, 1);
  assert.equal(saved[0]!.reason.length, 500);
});

test('an invalid mark is rejected with 400 and not saved', async () => {
  const { app, saved } = setup();
  for (const body of [{}, { taskId: 'T1', verdict: 'maybe', reason: 'x' }, { taskId: 'T1', verdict: 'agree', reason: '   ' }, { verdict: 'agree', reason: 'x' }]) {
    const res = await post(app, body);
    assert.equal(res.status, 400);
    assert.equal(await res.text(), 'need taskId, verdict, reason');
  }
  assert.equal(saved.length, 0);
});

test('with a token set, every route needs ?k=TOKEN', async () => {
  const { app } = setup('s3cret');
  assert.equal((await app.request('/api/today')).status, 403);
  assert.equal((await app.request('/api/today?k=wrong')).status, 403);
  assert.equal((await app.request('/api/today?k=s3cret')).status, 200);
  assert.equal((await post(app, {}, '/api/mark')).status, 403);
});

test('unknown paths are 404', async () => assert.equal((await setup().app.request('/nope')).status, 404));
