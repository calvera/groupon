/** Deterministic holdout: the same deal always lands in the same arm, with no state to keep. */
export function hash(str) {
  let h = 2166136261; // FNV-1a
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** 'holdout' deals keep getting tasks as today; 'suppress' deals are written to the suppression file. */
export const arm = (dealId, holdoutShare = 0.2, salt = 'soldouts-2027') => (hash(salt + dealId) / 2 ** 32 < holdoutShare ? 'holdout' : 'suppress');
