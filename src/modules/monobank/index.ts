import { Hono } from 'hono';

export const monobankRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'monobank', status: 'ok' }),
);
