import { isSupportedFopYear } from '../../shared/index.js';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthVariables } from '../auth/middleware.js';
import { getDashboardSummary } from './service.js';

const dashboardQuerySchema = z.object({
  year: z.coerce.number().int().refine(isSupportedFopYear, 'Unsupported reporting year').optional(),
  period: z.enum(['month', 'quarter', 'year']).optional(),
});

export const dashboardRoutes = new Hono<{ Variables: AuthVariables }>()
  .get('/health', (c) => c.json({ module: 'dashboard', status: 'ok' }))
  .use('*', authMiddleware)
  .get('/', zValidator('query', dashboardQuerySchema), async (c) => {
    const userId = c.get('user').id;
    const query = c.req.valid('query');
    const summary = await getDashboardSummary(userId, query);
    return c.json({ summary }, 200);
  });
