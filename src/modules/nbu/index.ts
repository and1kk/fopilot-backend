import { Hono } from 'hono';

export { getNbuRate, type NbuRate } from './stub.js';

export const nbuRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'nbu', status: 'ok' }),
);
