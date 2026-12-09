import { clean } from '../domain/themes.js';
import type { Cradle } from '../container.js';

export type Source = 'notes' | 'reviews' | 'refunds';
export const SOURCES: Source[] = ['notes', 'reviews', 'refunds'];
export interface Text { id: string; merchant: string; date: string; text: string }

export interface Texts {
  /** Free texts of one source, cleaned: rep notes, reviews rated 3 or below, refund reasons. */
  load(source: Source): Text[];
}

export const makeTexts = ({ files, config }: Pick<Cradle, 'files' | 'config'>): Texts => ({
  load(source) {
    const csv = (name: string) => files.readCsv(config.dataDir + name);
    const rows =
      source === 'notes' ? csv('rep_notes.csv').map((r) => ({ id: r.note_id!, merchant: r.merchant_id!, date: r.created_at!, text: r.text! }))
      : source === 'reviews' ? csv('reviews.csv').filter((r) => +r.rating! <= 3).map((r) => ({ id: r.review_id!, merchant: r.merchant_id!, date: r.created_at!, text: r.text! }))
      : csv('refunds.csv').map((r) => ({ id: r.refund_id!, merchant: r.merchant_id!, date: r.created_at!, text: r.reason_text! }));
    return rows.map((r) => ({ ...r, text: clean(r.text) }));
  },
});
