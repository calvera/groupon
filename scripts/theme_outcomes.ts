// What each AI-labelled reply theme means for restock and GP, and for the value of a call.
import { avg } from '../src/domain/stats.js';
import { hasGp, type WithGp } from '../src/domain/types.js';
import { buildContainer } from '../src/container.js';

const { dataset, replies } = buildContainer().cradle;
const rows = dataset.build();
const labels = replies.loadLabels();
console.log('labelled replies', Object.keys(labels).length);
const rep = replies.bySoldOut(rows, labels);
const withReply = rows.filter(hasGp).filter((r) => rep[r.id]);
console.log('sold-outs with a reply', Object.keys(rep).length, 'with gp30', withReply.length);
const pct = (x: number) => (100 * x).toFixed(0) + '%';
const line = (name: string, sub: WithGp[]) => {
  const c = sub.filter((r) => r.called), n = sub.filter((r) => !r.called);
  console.log(name.padEnd(26), 'n', String(sub.length).padStart(4), 'restock', pct(avg(sub.map((r) => +r.restocked))), 'gp30', avg(sub.map((r) => r.gp30)).toFixed(1).padStart(5),
    '| called', String(c.length).padStart(4), avg(c.map((r) => r.gp30)).toFixed(1).padStart(5), 'uncalled', String(n.length).padStart(4), avg(n.map((r) => r.gp30)).toFixed(1).padStart(5));
};
line('ALL with reply', withReply);
line('no reply', rows.filter(hasGp).filter((r) => !rep[r.id] && r.date >= '2025-08-12'));
const names = [...new Set(Object.values(rep).flatMap((x) => x.themes))];
for (const t of names) line(t, withReply.filter((r) => rep[r.id]!.themes.includes(t)));
console.log('-- and auto-replenish flag per theme');
for (const t of ['auto_topup_in_place', 'self_served_raise_done']) {
  const s = withReply.filter((r) => rep[r.id]!.themes.includes(t));
  console.log(t, 'structured AR flag set on', pct(avg(s.map((r) => +r.autoReplenish))));
}
