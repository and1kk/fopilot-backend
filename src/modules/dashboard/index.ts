import { Hono } from 'hono';

export const dashboardRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'dashboard', status: 'ok' }),
);
