# Change request: stop sold-out tasks for auto-replenished deals

**Service:** routing 2.15.0 → 2.16.0 · **Owner:** Merchant Ops (Hana) · **Requested by:** Dan Okafor · **Review:** Hana read the diff on 9 Dec at 09:55: "small, off by default, golden test for switch off, promised callbacks kept, stale file fails safe. good." **Still needs:** Greg's OK in writing in chat; Wednesday 15:00 change review. The peak freeze starts Monday and runs to 7 Jan, so the inert code needs today's review or Friday's last check, and the switch is a separate config change after the freeze (earliest review Wed 13 Jan 2027)

## What changes
- `routing/plan.py` and `routing/suppressions.py` read `input/suppressions.csv` when `suppress_soldout_tasks` is `true` and drop those sold-out tasks. The switch ships **off**; with it off, output is byte-identical to 2.15.0 (golden-file test).
- A nightly job writes the file: deals with a live auto-replenish schedule made by `merchant_ops` (not bulk), minus a 20% holdout chosen by a hash of the deal id. Holdout deals keep their tasks. About 1,230 deals today. The reference generator is `scripts/gen_suppressions.ts`; any producer of the same CSV will do.
- No other config, priors or ranking changes. The prod priors in `env_overrides.json` are untouched.

## Why
About 21% of sold-out tasks are on deals that refill on a schedule. In about 7,000 past sold-outs on live `merchant_ops` schedules (the deals this change touches; bulk excluded), a call attempt added about £0.70 GP after adjusting for prior GP (90% range −£0.10 to +£1.60; 96% restock regardless). Suppressing therefore costs at most about £1.60 a task, against £5.40 of rep time. Including bulk schedules the figure is £0.40, and on Priya's connected-call definition £1.58 raw; the range here is from `scripts/estimate.ts`. That is about 127 tasks and 25 rep-hours a week.

## Risk
| Risk | Size | Control |
|---|---|---|
| A suppressed deal needed a call after all | GP change per task −£1.57 to +£0.09 from history | 20% holdout; weekly readout; stop rule below |
| Schedule exists but doesn't fire | Monthly schedules take about 16 days to restock (p90 27) | Weekly check: suppressed deals restocked within 30 days must stay above 90% |
| Nightly job fails, file goes stale | Tasks return as today | Rows older than 7 days are ignored (tested). 7 is a judgement: schedules end about 7 a week (0.5% of live), so a week-old file wrongly suppresses about 0.5% of deals; shorter would bring all tasks back after a long weekend |
| Promised callback dropped | None | Promised callbacks are never suppressed (tested; the test fails if the guard is removed) |
| Switch set in two places | Rollback does nothing | `env_overrides.json` wins over `routing.json`; roll back in the file that sets it (tested) |
| Bulk schedules | Unknown | Excluded (n=159, range −£29 to +£81) |

## Tested
24 Python tests (13 new): switch off identical to today, switch on drops the deal, merchant-wide rows, promised callbacks kept, stale and missing file, do-not-contact intact, override precedence. **Not tested against the sandbox**: it was not provided. Needs a run there before the review.

## Two steps, so the switch flip is config only
1. **Code, switch off.** Output is byte-identical to 2.15.0 (golden test), so this step changes nothing for reps. Before the freeze, if Greg agrees.
2. **Switch on**, after 7 Jan, only with Greg's written OK. Hana flips it and logs show who did.

## Rollback
Set `suppress_soldout_tasks` to `false` where it is set. No hot reload: it applies at the next overnight run, so flip it before the evening run. Nothing else to undo; the file is ignored when the switch is off.

## When to stop
Stop (switch off) if any of these:
1. Holdout readout says `STOP`: the lower end of the 90% range for suppressed minus holdout GP is worse than −£5.40 per sold-out (the rep time saved).
2. At the interim read (Mon 29 Mar 2027), restock rate in the suppressed arm is more than 3 points below holdout.
3. Within-30-day restocks on suppressed deals fall below 90%.
4. Merchant Ops sees a merchant left sold out more than 14 days with no restock and no task.

Real number: `npx tsx scripts/holdout_readout.ts <go-live date>`. First read Mon 10 May 2027 if live on 14 Jan (12 weeks of sold-outs plus the 30-day outcome; a rule of thumb, replayed on history afterwards). It can show whether suppression loses more than the £5.40 of rep time per task (caught in about 95% of simulated 12-week runs at 20%; false alarm 3% to 7% for a single read, more with weekly looks). It cannot tell −£0.70 from zero (90% range about ±£2.3). History has no peak season, so treat all of this as untested for Nov to Dec.

## Open questions
- **Greg: who generates `suppressions.csv` each night?** Hana confirms nobody owns a job today, so this change does nothing until someone does. Ours is a reference generator only.
- Greg: who may add a **merchant-wide** row to the file? It suppresses every deal of that merchant, including future ones. Our generator never writes one.
- Greg: do schedules reliably fire? Can the inert code go in at today's 15:00 review or Friday's check?
- Hana: the `env_overrides.json` priors (0.46 vs 0.43) are the only thing in that file and are left untouched. They are a config change that needs Greg's review, so we did not change them. Ranking order depends only on called minus left-alone times value, so priors affect displayed GP, not the order.
