// The number for Dan: tasks removed per week, rep time freed, and the £ range. All inputs printed.
import { readFileSync } from 'node:fs';
import { buildContainer } from '../src/container.js';

const { params: p, dataset } = buildContainer().cradle;
const rows = dataset.build().filter((r) => r.date > '2026-08-04' && r.date <= '2026-10-27'); // 12 weeks, schedules fully in place
const weeks = 12;
const perWeek = rows.length / weeks;
const covered = rows.filter((r) => r.autoReplenish).length / rows.length;
const nFull = perWeek * covered, nHold = nFull * 0.8;
const timeValue = 12 * p.costPerMinute;
// GP change per suppressed task = minus the call uplift on live merchant_ops schedules (from estimate.ts), assuming every such task would have been called
const eff = JSON.parse(readFileSync('out/schedule_effect.json', 'utf8')) as { uplift: number; range90: [number, number] };
const gp = { low: -eff.range90[1], high: -eff.range90[0] };
const f = (x: number) => '£' + Math.round(x).toLocaleString('en-GB');
console.log({ soldOutsPerWeek: Math.round(perWeek), shareOnLiveSchedule: +covered.toFixed(3), tasksRemovedPerWeekFull: Math.round(nFull), withHoldout20pct: Math.round(nHold) });
console.log(`rep time freed: ${Math.round((nFull * 12) / 60)} hours/week at full rollout (${Math.round((nHold * 12) / 60)} during the holdout)`);
console.log(`value per week at full rollout: ${f(nFull * (timeValue + gp.low))} to ${f(nFull * (timeValue + gp.high))}  = ${f(52 * nFull * (timeValue + gp.low))} to ${f(52 * nFull * (timeValue + gp.high))} a year`);
console.log(`  = freed rep time at £${p.costPerMinute}/min (£${timeValue.toFixed(2)} a task) plus the GP change per task (${gp.low} to +${gp.high}). Time only counts if reps use it: there is a backlog today.`);
