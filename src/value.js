/**
 * Expected £ value of a rep call on one sold-out. Pure arithmetic, no AI.
 *
 *   value = upliftGp - repCost - refundRisk
 *   upliftGp   = upliftRate * priorMonthlyGp          (0 if the deal auto-replenishes)
 *   repCost    = minutes * costPerMinute
 *   refundRisk = pBigRaise[sizeBand] * excessRefunds[sizeBand]  (refunds after a raise above 1.5x cap)
 */
export const DEFAULT_PARAMS = {
  upliftRate: 0.040, // £ GP per £ of prior monthly GP, per call attempt (estimated, see scripts/estimate.mjs)
  upliftRateLow: 0.034, // lower end of the finer adjustment (decile x category x size)
  upliftRateHigh: 0.043, // top of the 90% bootstrap range
  maxFailedAttempts: 3, // routing.json
  minutes: 12, // routing.json minutes_per_task
  costPerMinute: 0.45, // ASSUMPTION (~£27/h loaded): confirm with Priya
  pBigRaise: { A: 0.071, B: 0.066, C: 0.065, D: 0.071 }, // share of calls ending in a raise above 1.5x the cap, by size band (estimated)
  excessRefunds: { A: 223, B: 19, C: 1, D: 0 }, // £ extra refunds after a big raise (estimated)
};

export function callValue(s, p = DEFAULT_PARAMS) {
  const upliftGp = s.autoReplenish ? 0 : p.upliftRate * s.priorMonthlyGp;
  const repCost = p.minutes * p.costPerMinute;
  const refundRisk = (p.pBigRaise[s.sizeBand] ?? 0) * (p.excessRefunds[s.sizeBand] ?? 0);
  return { upliftGp, repCost, refundRisk, net: upliftGp - repCost - refundRisk };
}

/** Round to whole £ for display; a call is worth it only if net is clearly positive. */
export const worthCalling = (v, margin = 0) => v.net > margin;
