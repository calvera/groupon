# Questions, by person

## Priya (data)
1. Is GP in `merchant_months.gp_gbp` before or after refunds? If it is already net, I am charging refund risk twice, and more large merchants become worth a call.
2. What does a rep's minute cost the business? I assumed £0.45 (about £27/h loaded). It sets the "don't bother" line and the £ range.
3. When a customer is refunded after a sold-out raise, what does it cost us: the full refund, or only the GP we kept on that voucher? I charge the full refund.
4. 1,430 activities with subject "Deal Alert sent" are logged as type `call`. Is that a logging quirk, and are there other automated rows that look like rep calls? I now exclude these. Before I did, they made February 2026 look like a campaign month.
5. What is `value_30d_gbp` in the routing input? It does not match the merchant's recent monthly GP (M11006: 52 against a recent 55 to 221).
6. Is `activities.csv` a complete log of rep calls? Unlogged calls would make "uncalled" sold-outs look better than they are.

## Hana (routing)
7. Can you ask whoever owns the activity log to fix or flag "Deal Alert sent" rows logged as calls? Other things in the data: a do-not-contact merchant (Serene Beauty Rooms) replied to an alert asking for a raise (25 replies in total come from do-not-contact merchants); 80 replies have encoding damage ("â€™"); one activity says "cap reduced", one is a refund-complaint note filed under notes.
8. Diff attached (`docs/routing-2.16.0.diff`, 233 lines, 12 new tests). Anything you would change before Greg sees it? Specifically: promised callbacks are never suppressed, and rows older than 7 days are ignored.
9. The `env_overrides.json` priors (0.46 vs 0.43) are untouched. They only change displayed GP, not task order. Fine to leave until after the freeze?

## Greg (caps, automations, sandbox)
10. Who generates `input/suppressions.csv` every night? Hana says nobody owns a job today. Without an owner, the switch does nothing. My reference generator is Node; the CSV format is the contract.
11. Do auto-replenish schedules reliably fire? In 8,000 past sold-outs on a schedule, 96% restocked (monthly schedules take about 16 days, p90 27). Is there a known failure mode, such as paused or failed top-ups?
12. What are the 329 `merchant_ops_bulk` schedules? They sit on much higher-value deals (about £155 GP per sold-out) and I left them as tasks. Safe to treat the same way?
13. The routing README freezes routing until 7 Jan. Is any part of this allowed earlier (for example the holdout start), or is Wed 13 Jan the first review that can take it?
14. Sandbox: where do I find the key and the Sandbox API page? I want to run the change there before the review.

## A rep who knows these merchants
15. 10 minutes with `out/rep_check.csv`: 36 sold-outs, our advice and the merchant's own words. For each, would you call, and why? Where do you disagree?
16. Does "below about £140 to £170 a month of GP isn't worth 12 minutes" match your gut?

## Dan
17. Is a change that is ready, tested and off by default acceptable for Thursday, given it cannot go live before 7 Jan?
18. Is a 20% holdout acceptable? It gives a firm read around 10 May 2027. A bigger holdout gives an earlier read but suppresses fewer tasks.
19. Rep cost per hour: use my £27, or is there a number Finance stands behind?
