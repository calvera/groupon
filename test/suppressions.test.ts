import test from 'node:test';
import assert from 'node:assert/strict';
import { suppressionRows, toCsv } from '../src/domain/suppressions.js';

const S = (o: Record<string, string> = {}) => ({ deal_id: 'D1-1', merchant_id: 'M1', start_date: '2026-01-01', end_date: '', cadence: 'weekly', created_by: 'merchant_ops', ...o });

test('live schedule is suppressed', () => assert.equal(suppressionRows([S({})], '2026-10-27').length, 1));
test('ended schedule is not', () => assert.equal(suppressionRows([S({ end_date: '2026-10-01' })], '2026-10-27').length, 0));
test('not yet started is not', () => assert.equal(suppressionRows([S({ start_date: '2026-11-01' })], '2026-10-27').length, 0));
test('schedule ending in the future still counts', () => assert.equal(suppressionRows([S({ end_date: '2027-06-22' })], '2026-10-27').length, 1));
test('bulk-created schedules are left as tasks', () => assert.equal(suppressionRows([S({ created_by: 'merchant_ops_bulk' })], '2026-10-27').length, 0));
test('csv has the header routing expects and quotes commas', () => {
  const csv = toCsv([{ deal_id: 'D1', merchant_id: 'M1', reason: 'a, b', source: 's', added_on: '2026-10-27' }]);
  assert.equal(csv, 'deal_id,merchant_id,reason,source,added_on\nD1,M1,"a, b",s,2026-10-27\n');
});
