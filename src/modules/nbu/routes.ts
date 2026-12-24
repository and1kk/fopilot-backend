import { currencyCodeSchema } from '../../shared/index.js';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';
import { getNbuRate } from './service.js';

const nbuRateQuerySchema = z.object({
  currency: currencyCodeSchema,
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date format')
    .optional(),
});

export const nbuRoutes = new Hono()
  .get('/health', (c) => c.json({ module: 'nbu', status: 'ok' }))
  .get('/rate', zValidator('query', nbuRateQuerySchema), async (c) => {
    const { currency, date } = c.req.valid('query');

    let targetDate = new Date();
    if (date !== undefined) {
      targetDate = new Date(`${date}T00:00:00.000Z`);
      if (Number.isNaN(targetDate.getTime()) || targetDate.toISOString().slice(0, 10) !== date) {
        return c.json({ error: 'Invalid calendar date' }, 400);
      }
    }

    try {
      const rate = await getNbuRate(currency, targetDate);
      return c.json({ rate }, 200);
    } catch (error) {
      console.error('NBU rate lookup failed:', error);
      return c.json({ error: 'Failed to fetch NBU exchange rate' }, 502);
    }
  });
