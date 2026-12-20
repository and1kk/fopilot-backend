import { zValidator } from '@hono/zod-validator';
import type { Context } from 'hono';
import { Hono } from 'hono';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  transactionIdParamSchema,
  updateTransactionSchema,
} from './schemas.js';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
} from './service.js';

/**
 * Временный helper до мерджа Better Auth (`authMiddleware`) от Андрея.
 * После интеграции authMiddleware заменить на `c.get('user').id`.
 */
function getTempDevUserId(c: Context): string {
  return c.req.header('x-dev-user-id') ?? 'seed-user-fop3';
}

export const transactionsRoutes = new Hono()
  .get('/health', (c) => c.json({ module: 'transactions', status: 'ok' }))
  .get('/', zValidator('query', listTransactionsQuerySchema), async (c) => {
    const userId = getTempDevUserId(c);
    const query = c.req.valid('query');
    const items = await listTransactions(userId, query);
    return c.json({ items });
  })
  .post('/', zValidator('json', createTransactionSchema), async (c) => {
    const userId = getTempDevUserId(c);
    const body = c.req.valid('json');
    const item = await createTransaction(userId, body);
    return c.json({ item }, 201);
  })
  .patch(
    '/:id',
    zValidator('param', transactionIdParamSchema),
    zValidator('json', updateTransactionSchema),
    async (c) => {
      const userId = getTempDevUserId(c);
      const { id } = c.req.valid('param');
      const body = c.req.valid('json');
      const item = await updateTransaction(userId, id, body);

      if (!item) {
        return c.json({ error: 'Transaction not found' }, 404);
      }

      return c.json({ item });
    },
  )
  .delete('/:id', zValidator('param', transactionIdParamSchema), async (c) => {
    const userId = getTempDevUserId(c);
    const { id } = c.req.valid('param');
    const deleted = await deleteTransaction(userId, id);

    if (!deleted) {
      return c.json({ error: 'Transaction not found' }, 404);
    }

    return c.json({ deleted: true });
  });
