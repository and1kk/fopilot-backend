import { Hono } from 'hono';

export const nbuRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'nbu', status: 'ok' }),
);
