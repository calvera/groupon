import type { Row } from './types.js';

export interface SuppressionRow { deal_id: string; merchant_id: string; reason: string; source: string; added_on: string }

/**
 * Suppression rows for routing/input/suppressions.csv: deals with a live auto-replenish schedule.
 * Evidence: adjusted call uplift on these is about £0 (see README). Bulk-created schedules are
 * left out: too few observations (n=159) to say a call doesn't pay there.
 */
export function suppressionRows(schedules: Row[], asOf: string): SuppressionRow[] {
  return schedules
    .filter((s) => s.created_by === 'merchant_ops' && s.start_date <= asOf && (!s.end_date || s.end_date >= asOf))
    .map((s) => ({ deal_id: s.deal_id, merchant_id: s.merchant_id, reason: `auto-replenish ${s.cadence}`, source: 'merchant_ops', added_on: asOf }));
}

const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
export const toCsv = (rows: SuppressionRow[]) =>
  ['deal_id,merchant_id,reason,source,added_on', ...rows.map((r) => [r.deal_id, r.merchant_id, r.reason, r.source, r.added_on].map(q).join(','))].join('\n') + '\n';
