# Sold-outs: who should get a call

A rep tool for today's sold-outs, a money model, a routing change behind one switch, and a holdout to measure it.

## Run it

```
npm install
npm test                                   # 26 tests (Node)
cd routing && python3 -m unittest discover -s tests   # 24 tests (Python, the routing service)
```

Data pack goes in `data/` (not committed, it holds merchant data).

| What | Command |
|---|---|
| Rep tool (phone-friendly) | `REP_TOKEN=secret npm start` then open `http://localhost:3000/?k=secret` |
| Re-estimate the model | `node scripts/estimate.mjs` (writes `out/params.json`) |
| Headline number | `node scripts/headline.mjs` |
| Suppression file + holdout split | `node scripts/gen_suppressions.mjs [date] [out.csv] [holdoutShare]` |
| Real number from the holdout | `node scripts/holdout_readout.mjs <go-live date>` |
| Sheet for a rep to check our advice | `node scripts/rep_sheet.mjs` (writes `out/rep_check.csv`) |
| Check the AI's quotes are verbatim | `node scripts/verify_themes.mjs` |

Reps' marks (agree/disagree with a reason) append to `out/marks.jsonl`.

## Rollback

Switch `suppress_soldout_tasks` off **in the file where it was switched on**. `routing/config/env_overrides.json` is loaded last and wins over `routing/config/routing.json`, so switching it off in the wrong one changes nothing. It applies from the next overnight run. With the switch off, output is identical to 2.15.0.

## What we found

- **Priya's memo is right about the raw gap and wrong about the cause.** Called sold-outs earn £33 GP in the next 30 days, uncalled £18. Reps call the big merchants. Adjusted for the merchant's prior GP, a call attempt adds about **£10** (90% range £9.40 to £10.95). Finer adjustment (by category, size, rep, month, more bins) gives £9.60 to £10.20, so we use £8.60 to £10.95 as the range. Unmeasured selection could still push the true value lower; only the holdout settles it.
- **Calls on auto-replenished deals add nothing.** Weekly, fortnightly and monthly schedules: adjusted uplift +£0.90, +£0.70, +£0.70 (each range spans £0: −£0.90 to +£2.20). 96% restock anyway. About 21% of sold-outs are on a live schedule.
- **Small merchants don't pay for the call.** Uplift is about 4% of prior monthly GP, a call costs 12 minutes. Break-even is about £140 a month of GP for size C and D, £160 for B and £440 for A (refund risk is heavy there). On today's list 15 of 36 tasks fall below it.
- **The effect comes from conversations, not attempts.** A call that gets no answer looks like no call.
- **Big raises cause refunds.** Raising a cap by 1.5x or more is followed by about £223 extra refunds for size-A merchants, £19 for B, about nothing for C and D. About 6% of calls end in such a raise.

## The AI part

No API key was available, so the reading was done by Claude subagents (sessions in `ai-sessions/`), and code checks it.

1. One agent read a sample of 360 texts (merchant replies, rep notes, low-rated reviews, refund reasons), proposed 12 themes with verbatim quotes, labelled the sample, then labelled a separate 240 blind (`out/ai_themes.json`). `verify_themes.mjs` confirms all 60 quotes are exact substrings of the source.
2. Cue-phrase rules built from those themes failed on negation ("top up not set", "no auto top-up"). Precision for auto_topup was 0.44 on the blind sample, so they are not used.
3. Four agents labelled all 2,840 merchant replies against a fixed 9-theme codebook. Agreement with the independent labels on the 200 overlapping replies is 98% to 100% per cell (inflated by themes being absent in most cells; disagreements are scattered, not systematic).
4. Code joins each reply to the sold-out it answers (alerts go out on the sold-out date, so the match is exact) and measures what each theme means for outcomes (`scripts/theme_uplift.mjs`).

What the notes told us:

- Most reply themes **do not** separate call value beyond noise (ranges are wide; replies cover about 6% of sold-outs).
- "I already raised it via the link" (n=132): £11, range −£5 to +£27, so no evidence to skip. The tool only says to look at the live cap first.
- "Wants to change the deal" (n=192): about £23, range £9 to £33, the best of any theme. These are conversations; the tool says call.
- "Merchant is away or out of office" (n=439): £13, range £5 to £19. The tool says try later, not skip.
- "We have auto top-up" in the text, with no schedule on file, is **not** a reason to skip (n=98, range −£10 to £38). Only the schedule table is used to suppress.
- A do-not-contact merchant replied asking for a raise. The tool says ask Ops, not call.
- Rep notes are mostly written after wins, so they overstate what works. Reviews and refund reasons don't tie to a specific cap. That is why only replies are labelled in bulk.

**Not done: the check against a rep who knows these merchants.** `out/rep_check.csv` is ready for one. Until someone fills it in, treat the advice as unvalidated by a human.

## Priya's memo

Reproduced exactly (`scripts/replicate_memo.mjs`, feedback in `docs/memo-review.md`). Her £11 is right as an average over merchants reps already call. It does not carry to "call more": 25% of her left-alone group is on auto-replenish (about £1 a call), the next calls go to smaller merchants, and rep time is not subtracted. Calling every sold-out not yet reached and off schedule is worth about £22k a year net in my model (£82k if refunds are ignored, £146k as a gross ceiling), against the memo's £343k.

## A data problem we found

1,430 activities with subject "Deal Alert sent" are logged as type `call`. All are on one rep id (R16), last 0 to 4 seconds, and fall on 24 days in February 2026, so a system wrote them under that id (probably the alerts service during the CRM migration), not a person. A scan for other automated-looking rows found none: the only calls under 10 seconds are 364 "No answer" calls spread across all reps at about 2% each, and every real restock call lasts at least 130 seconds. Our first estimate counted them as calls, which also made February 2026 look like a campaign month and gave a false low estimate of £5. They are now excluded (`src/dataset.js`). Worth fixing at source and telling Hana.

## Decisions

- **Money is plain arithmetic** (`src/value.js`): uplift − rep time − refund risk. Parameters come from `out/params.json`, with the 12 minutes taken from `routing.json`.
- **Routing change is deliberately narrow:** live auto-replenish schedules only, `merchant_ops` only. The 329 bulk schedules are left alone (159 observations, range −£29 to +£81 per sold-out).
- **The holdout lives in the file generator, not in routing.** Deals are split by a hash of the deal id (20% holdout by default) and holdout deals are simply left out of the file. Routing needs no extra code and rollback stays one switch.
- **Promised callbacks always win**, as in today's routing.
- **Failing safe:** a stale or missing suppression file means tasks come back.
- Refund risk is charged at face value of the refund. Conservative; see assumptions.

## Assumptions that move the answer

1. **Rep cost £0.45 a minute (about £27 an hour loaded).** My guess. Priya or Finance should replace it. It sets the "don't bother" line and the £ range.
2. **Refunds are charged at face value on top of the 30-day GP, less the part already inside it.** Priya confirms `gp_30d_after_gbp` is net of refunds landing inside its 30 days; later ones show in `merchant_months.csv`, where the refund risk is measured. That measure overlaps the window a little, so `scripts/estimate.mjs` now subtracts the within-30-day part taken from `refunds.csv`: size A £223 → £172, B £19 → £17, C and D unchanged. The log and the monthly table may not reconcile exactly, so treat £172 as an estimate. What a refund really costs us (full value or only the GP we kept) is open, asked of Dan or Greg's team. `chargeRefundRisk: false` in `src/value.js` shows the effect of dropping it.
3. **Uplift is proportional to prior GP.** Checked by decile, not proved.
4. **Rep time freed is spent on other tasks.** There is a backlog today (16 of 36 tasks carried over), so plausible, not measured.

## What it can't do

- It was **not run against Greg's sandbox** (not provided). Tests run against the supplied routing code and the data pack only.
- The uplift is observational. Adjusting for prior GP removes the largest bias we could see, not all of it. The holdout is the real answer.
- It can't tell a merchant who will restock by themselves from one who won't, except through the schedule table.
- The rep tool runs from a file: today's list is the sample file in `routing/input`, and replies and schedules are as of 27 Oct 2026. It is not connected to live data.
- Marks are stored but do not feed back into the advice.
- The sandbox was not used: no key was available to me, and its routing switch needs Greg's written OK even there. Not hosted either.
- The tool is not hosted. It runs locally behind a token. Hosting it needs a decision on where merchant names may live.
- The suppression generator is Node. Production may want the same file produced by whatever Ops already run; the CSV format is the contract.

## What we cut, and why

| Cut | Why |
|---|---|
| Notes, reviews and refund text mined at scale | Replies are the only text tied to a specific sold-out. Others were sampled only. |
| Regex rules for themes | Failed on negation. A language model has to read it. |
| Regression or propensity model for uplift | Five different stratifications agree within £0.60 and a placebo on history shows no phantom effect. More modelling would not beat a holdout. |
| Per-rep, per-category and seasonal effects | Not enough time. Possible later from the same table. |
| Suppressing bulk schedules, small merchants, or "do not bother" themes | Not enough evidence, or a bigger change than a freeze can carry. The tool advises on small merchants; routing does not act on it. |
| Marks feeding back into the model | Needs volume first. |
| Hosting | Needs a decision on where merchant data may be served. |
| Check with a rep, test in sandbox | Needs people and access I did not have. Both are open. |

## Layout

`src/` model, recommendation, server · `public/` phone page · `routing/` the routing service with the change · `scripts/` estimation, generator, readout · `test/` · `out/` AI labels and parameters (rep marks excluded) · `docs/` the two documents for people · `ai-sessions/` raw session logs (check before sharing: they include the pasted brief and an email address).
