import type { Cradle } from '../container.js';

export interface Mark { taskId: string; merchantId?: string | undefined; verdict: 'agree' | 'disagree'; reason: string }

export interface Marks {
  /** Save a rep's verdict on a card (one JSON line). */
  add(m: Mark): void;
}

export const makeMarks = ({ files, config }: Pick<Cradle, 'files' | 'config'>): Marks => ({
  add: (m) => files.append(config.marksFile, JSON.stringify({ at: new Date().toISOString(), ...m }) + '\n'),
});
