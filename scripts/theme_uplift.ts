import { avg } from '../src/domain/stats.js';
import { uplift, bootstrap } from '../src/domain/uplift.js';
import { isMeasured, type Measured } from '../src/domain/types.js';
import { buildContainer } from '../src/container.js';

const { dataset, replies } = buildContainer().cradle;
const rows = dataset.build(), rep = replies.bySoldOut(rows, replies.loadLabels());
const ok = rows.filter(isMeasured);
const show = (name: string, sub: Measured[]) => {
  const u = uplift(sub, 3), [lo, hi] = bootstrap(sub, (s) => uplift(s, 3), 200);
  console.log(name.padEnd(26), 'n', String(sub.length).padStart(5), 'adj uplift £', u.toFixed(1).padStart(6), `[${lo.toFixed(1)}, ${hi.toFixed(1)}]`, 'meanPriorGP', avg(sub.map((r) => r.priorMonthlyGp)).toFixed(0));
};
show('no reply, no AR schedule', ok.filter((r) => !rep[r.id] && !r.autoReplenish));
show('schedule on file', ok.filter((r) => r.autoReplenish));
const withR = ok.filter((r) => rep[r.id]);
for (const t of ['willing_to_raise', 'capacity_limited', 'declined_no_reason', 'auto_topup_in_place', 'self_served_raise_done', 'alert_fatigue_opt_out', 'unreachable_try_later', 'new_or_changed_deal', 'link_or_trust_confusion'])
  show(t, withR.filter((r) => rep[r.id]!.themes.includes(t) && !r.autoReplenish));
show('auto_topup text + schedule', withR.filter((r) => rep[r.id]!.themes.includes('auto_topup_in_place') && r.autoReplenish));
show('auto_topup text, NO schedule', withR.filter((r) => rep[r.id]!.themes.includes('auto_topup_in_place') && !r.autoReplenish));
