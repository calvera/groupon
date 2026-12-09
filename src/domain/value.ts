/**
 * Expected £ value of a rep call on one sold-out. Pure arithmetic, no AI.
 *
 *   value = upliftGp - repCost - refundRisk
 *   upliftGp   = upliftRate * priorMonthlyGp          (0 if the deal auto-replenishes)
 *   repCost    = minutes * costPerMinute
 *   refundRisk = pBigRaise[sizeBand] * excessRefunds[sizeBand]  (refunds after a raise above 1.5x cap)
 *
 * gp_30d_after_gbp is net of refunds only inside its 30 days; later refunds show in merchant_months
 * (data pack README). refundRisk is measured from those later months, so it is not already inside upliftGp.
 * It is charged at the refund's face value (conservative). Set chargeRefundRisk false to see the effect.
 */
export interface Params {
  upliftRate: number; upliftRateLow: number; upliftRateHigh: number; chargeRefundRisk: boolean;
  maxFailedAttempts: number; minutes: number; costPerMinute: number;
  pBigRaise: Record<string, number>; excessRefunds: Record<string, number>;
}

export interface ValueInput { autoReplenish?: boolean; priorMonthlyGp: number | null; sizeBand: string }

export const DEFAULT_PARAMS: Params = {
  upliftRate: 0.040, // £ GP per £ of prior monthly GP, per call attempt (estimated, see scripts/estimate.ts)
  upliftRateLow: 0.034, // lower end of the finer adjustment (decile x category x size)
  upliftRateHigh: 0.043, // top of the 90% bootstrap range
  chargeRefundRisk: true, // refunds that arrive after the 30-day window are not in the uplift
  maxFailedAttempts: 3, // routing.json
  minutes: 12, // routing.json minutes_per_task
  costPerMinute: 0.45, // ASSUMPTION (~£27/h loaded): confirm with Priya
  pBigRaise: { A: 0.071, B: 0.066, C: 0.065, D: 0.071 }, // share of calls ending in a raise above 1.5x the cap, by size band (estimated)
  excessRefunds: { A: 172, B: 17, C: 1, D: 0 }, // £ extra refunds after a big raise (estimated)
};

export function callValue(s: ValueInput, p: Params = DEFAULT_PARAMS) {
  const upliftGp = s.autoReplenish ? 0 : p.upliftRate * (s.priorMonthlyGp ?? 0);
  const repCost = p.minutes * p.costPerMinute;
  const refundRisk = (p.pBigRaise[s.sizeBand] ?? 0) * (p.excessRefunds[s.sizeBand] ?? 0);
  return { upliftGp, repCost, refundRisk, net: upliftGp - repCost - (p.chargeRefundRisk ? refundRisk : 0) };
}

/** Round to whole £ for display; a call is worth it only if net is clearly positive. */
export const worthCalling = (v: { net: number }, margin = 0) => v.net > margin;
