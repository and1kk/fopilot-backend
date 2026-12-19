import { Hono } from 'hono';

export const authRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'auth', status: 'ok' }),
);
