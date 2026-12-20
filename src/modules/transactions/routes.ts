import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { authMiddleware, type AuthVariables } from '../auth/middleware.js';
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

export const transactionsRoutes = new Hono<{ Variables: AuthVariables }>()
  .get('/health', (c) => c.json({ module: 'transactions', status: 'ok' }))
  .use('*', authMiddleware)
  .get('/', zValidator('query', listTransactionsQuerySchema), async (c) => {
    const userId = c.get('user').id;
    const query = c.req.valid('query');
    const items = await listTransactions(userId, query);
    return c.json({ items });
  })
  .post('/', zValidator('json', createTransactionSchema), async (c) => {
    const userId = c.get('user').id;
    const body = c.req.valid('json');
    const item = await createTransaction(userId, body);
    return c.json({ item }, 201);
  })
  .patch(
    '/:id',
    zValidator('param', transactionIdParamSchema),
    zValidator('json', updateTransactionSchema),
    async (c) => {
      const userId = c.get('user').id;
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
    const userId = c.get('user').id;
    const { id } = c.req.valid('param');
    const deleted = await deleteTransaction(userId, id);

    if (!deleted) {
      return c.json({ error: 'Transaction not found' }, 404);
    }

    return c.json({ deleted: true });
  });
