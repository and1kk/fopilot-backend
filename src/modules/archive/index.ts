import { Hono } from 'hono';

export const archiveRoutes = new Hono().get('/health', (c) =>
  c.json({ module: 'archive', status: 'ok' }),
);
