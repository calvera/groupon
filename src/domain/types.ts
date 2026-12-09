export type Row = Record<string, string>;

/** A sold-out joined to merchant, call activity, auto-replenish cover and prior GP. */
export interface SoldOut {
  id: string; dealId: string; merchantId: string; date: string;
  cap: number; newCap: number | null; restocked: boolean; gp30: number | null;
  called: boolean; outcome: 'raised' | 'nochange' | 'noanswer' | 'nocall';
  sizeBand: string; category: string; repId: string;
  priorMonthlyGp: number | null; autoReplenish: boolean;
  before: Row | undefined; after: Row | undefined;
}

/** A merchant's reply, attached to the sold-out it answers. */
export interface Reply { replyId: string; receivedAt: string; text: string; themes: string[] }

export type Action = 'call' | 'skip' | 'other';

export type WithGp = SoldOut & { gp30: number };
export type Measured = WithGp & { priorMonthlyGp: number };

/** Sold-outs whose 30-day GP is known. */
export const hasGp = (r: SoldOut): r is WithGp => r.gp30 != null;
/** Sold-outs with both 30-day GP and prior monthly GP, as the uplift estimates need. */
export const isMeasured = (r: SoldOut): r is Measured => r.gp30 != null && r.priorMonthlyGp != null;
