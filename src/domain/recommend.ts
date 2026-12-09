import { callValue, DEFAULT_PARAMS, type Params } from './value.js';
import type { Action } from './types.js';

export interface Situation {
  callbackPromised: boolean; doNotContact: boolean; failedAttempts: number; autoReplenish: boolean;
  cadence?: string; priorMonthlyGp: number | null; sizeBand: string; reply?: { text: string; themes: string[] };
}

export interface Recommendation { action: Action; headline: string; why: string; value: { low: number; mid: number; high: number }; quote: string | undefined }

const gbp = (x: number) => `£${Math.round(x)}`;

/**
 * What the rep should do with one sold-out, and why. Hard rules first, then the money.
 * s: {callbackPromised, doNotContact, failedAttempts, autoReplenish, cadence, priorMonthlyGp, sizeBand, reply?: {text, themes}}
 * p: params incl. upliftRateLow/High for the £ range.
 */
export function recommend(s: Situation, p: Params = DEFAULT_PARAMS): Recommendation {
  const v = callValue(s, p);
  const range = (rate: number) => callValue(s, { ...p, upliftRate: rate }).net;
  const value = { low: range(p.upliftRateLow), mid: v.net, high: range(p.upliftRateHigh) };
  const themes = s.reply?.themes ?? [];
  const quote = s.reply?.text;
  const out = (action: Action, headline: string, why: string): Recommendation => ({ action, headline, why, value, quote });

  if (s.doNotContact && themes.includes('willing_to_raise')) return out('other', 'Marked do-not-contact, but they asked for a raise', 'Their own reply asks for more vouchers. Do not call: ask Ops whether the flag still applies.');
  if (s.doNotContact) return out('skip', 'Do not contact', 'Merchant is marked do-not-contact.');
  if (s.callbackPromised) return out('call', 'Call: you promised a callback', 'Someone told this merchant we would ring. That comes first whatever it is worth.');
  if (s.failedAttempts >= p.maxFailedAttempts) return out('other', 'Paused: too many failed attempts', `${s.failedAttempts} failed attempts. Try another channel or leave it.`);
  if (s.autoReplenish) return out('skip', `Don't bother: auto top-up (${s.cadence})`, 'This deal refills itself on a schedule. In 7,000+ past sold-outs like it, calling added about £1 or less.');
  if (themes.includes('self_served_raise_done')) return out('other', 'Check first: merchant says they raised it themselves', 'They say they already raised it. Look at the live cap first; if it is up, there is nothing to ask.');
  if (themes.includes('unreachable_try_later')) return out('other', 'Try later: merchant is away', 'Their reply says they are away or out of office. Call when they are back.');
  if (themes.includes('new_or_changed_deal')) return out('call', 'Call: merchant wants to change the deal', 'They asked to change or relaunch the deal. This is a conversation, not a cap bump; these calls paid best.');
  if (v.net <= 0) return out('skip', "Don't bother: too small to pay for the call", `Expected gain ${gbp(v.upliftGp)} against ${gbp(v.repCost)} of rep time${v.refundRisk >= 1 ? ` and ${gbp(v.refundRisk)} of expected refunds` : ''}.`);
  const risk = v.refundRisk >= 5 ? ` Keep any raise under 1.5x the cap: bigger raises on large merchants led to about ${gbp(v.refundRisk)} of refunds a call.` : '';
  return out('call', `Call: worth about ${gbp(value.mid)}`, `Expected gain ${gbp(v.upliftGp)} minus ${gbp(v.repCost)} rep time minus ${gbp(v.refundRisk)} refund risk.${risk}`);
}
