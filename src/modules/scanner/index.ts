import { Hono } from 'hono';

export const scannerRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'scanner', status: 'ok' }),
);
