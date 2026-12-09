import { readFileSync } from 'node:fs';
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import * as z from 'zod';
import type { Cradle } from '../container.js';

const markSchema = z.object({
  taskId: z.string().min(1),
  merchantId: z.string().optional(),
  verdict: z.enum(['agree', 'disagree']),
  reason: z.string().trim().min(1).transform((s) => s.slice(0, 500)),
});

/** The rep tool's HTTP API. Optional `?k=TOKEN` gate on every route. */
export const makeApp = ({ cards, marks, config }: Pick<Cradle, 'cards' | 'marks' | 'config'>) => {
  const today = cards.build();
  return new Hono()
    .use(async (c, next) => {
      if (config.token && c.req.query('k') !== config.token) return c.text('forbidden', 403);
      await next();
    })
    .get('/', (c) => c.html(readFileSync('public/index.html', 'utf8')))
    .get('/api/today', (c) => c.json(today))
    .post('/api/mark', zValidator('json', markSchema, (result, c) => {
      if (!result.success) return c.text('need taskId, verdict, reason', 400);
    }), (c) => {
      const { taskId, merchantId, verdict, reason } = c.req.valid('json');
      marks.add({ taskId, merchantId, verdict, reason });
      return c.json({ ok: true });
    })
    .notFound((c) => c.text('not found', 404));
};
