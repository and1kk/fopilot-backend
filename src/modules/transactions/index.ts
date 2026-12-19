import { Hono } from 'hono';

export const transactionsRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'transactions', status: 'ok' }),
);
