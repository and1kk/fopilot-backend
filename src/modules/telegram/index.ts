import { Hono } from 'hono';

export const telegramRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'telegram', status: 'ok' }),
);
