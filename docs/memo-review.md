# Feedback on the restock memo (for Priya)

Written for: Priya Nair, Sales Analytics. Not for Dan.

I rebuilt your table from the data pack with your definitions (connected call of 2 minutes or more, size-band comparison, October 2025 to September 2026). It matches exactly: 30,534 sold-outs, 8,628 / 5,675 / 16,231, £36.53 / £20.29 / £18.98, weighted difference £11.08. `scripts/replicate_memo.mjs` does it. The arithmetic is right and the direction is right. My questions are about what the £11 can be used for.

## Where we agree
Calls help. Using ten prior-GP bands inside each size band your £11.08 becomes £10.07; five different adjustments of mine give £9.60 to £10.20 per call attempt. No disagreement on the size of the effect for deals where calls work.

## Where I think it needs a second look
1. **Auto-replenish deals are in both groups.** 18.6% of sold-outs sit on a live schedule, 25% of your "left alone" group and 6% of "called". On them a call adds about £1.60 (£1.58 on your definitions; 96% restock anyway). Take them out and your method gives £14.67 (£13.44 with prior-GP bands). So the memo understates the effect where calls work and overstates it for the queue as a whole. The caveat "automated actions assumed negligible" doesn't hold: it is about 5,700 sold-outs a year.
2. **£11 is an average over merchants reps already reach, not over those they'd add.** Called sold-outs have a mean prior monthly GP of £323; those not yet reached (off schedule) £218. The effect scales with merchant GP, about 4% of prior monthly GP, so the next call is worth less than the average one.
3. **Rep time is not subtracted.** 12 minutes at an assumed £27/h is about £5.40. Break-even is about £140 of monthly merchant GP (£440 for size A once refund risk is included).
4. **£340k assumes every one of 600 weekly tasks gets a connected call worth £11.** My model for calling every sold-out not yet reached and off schedule: about £22k a year net (£11k to £27k across the uplift range). Sensitivity: £82k if refunds are not charged, £41k with cheaper reps, £146k as a gross ceiling with free reps and no refunds. Your own band effects give the same picture: £141k gross, £50k after rep time, before refunds. Tens of thousands, not hundreds.
5. **Automating cap raises for top merchants is where the risk is.** After a raise of 1.5x the cap or more, size-A merchants see about £223 more in refunds (B about £19, C and D about nothing). Those refunds mostly arrive after 30 days, so they are not in the memo's outcome (`gp_30d_after_gbp` nets refunds only inside the window). Greg has also said automated raises come through his team, not before January.
6. **Observational data.** The memo says so. Four size bands are coarse: size A alone spans a wide GP range. The holdout in this repo is the way to settle it.

## Data notes you may want
- 1,430 "Deal Alert sent" rows are logged as calls, all in February 2026 (the CRM migration). They last about 2 seconds, so they are not in your 2-minute "called" group. Your figures aren't affected. Anything that counts any logged call is.
- 526 activity rows are exact duplicates from the sync replay. They don't change who counts as called.

## Suggested walk-through (30 min)
1. Replication, step by step (5 min).
2. Auto-replenish and the marginal-call point (10 min).
3. What the numbers can support: routing the queue, not automating A-band raises (10 min).
4. Your corrections to my assumptions: rep cost per minute and what a refund costs us (5 min).
