import type { Flag } from '../domain/flags.js';
import type { Cradle } from '../container.js';

export interface Flags {
  /** Flags for one merchant, newest first, each with the verbatim quote behind it. */
  forMerchant(merchantId: string): Flag[];
}

/** Reads out/merchant_flags.json (written by scripts/label_texts.ts); no file means no flags. */
export const makeFlags = ({ files, config }: Pick<Cradle, 'files' | 'config'>): Flags => {
  const path = config.outDir + 'merchant_flags.json';
  const all: Record<string, Flag[]> = files.exists(path) ? files.readJson(path) : {};
  return { forMerchant: (id) => all[id] ?? [] };
};
