import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { archiveRoutes } from './modules/archive/index.js';
import { authRoutes } from './modules/auth/index.js';
import { dashboardRoutes } from './modules/dashboard/index.js';
import { monobankRoutes } from './modules/monobank/index.js';
import { nbuRoutes } from './modules/nbu/index.js';
import { profileRoutes } from './modules/profile/index.js';
import { scannerRoutes } from './modules/scanner/index.js';
import { telegramRoutes } from './modules/telegram/index.js';
import { transactionsRoutes } from './modules/transactions/index.js';

const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';

const app = new Hono()
  .basePath('/api')
  .use(
    '*',
    // credentials: true + конкретный origin (не '*') нужны, чтобы браузер отправлял HttpOnly cookie
    cors({
      origin: frontendUrl,
      credentials: true,
    }),
  )
  .get('/health', (c) => c.json({ status: 'ok' }))
  .route('/auth', authRoutes)
  .route('/monobank', monobankRoutes)
  .route('/nbu', nbuRoutes)
  .route('/dashboard', dashboardRoutes)
  .route('/telegram', telegramRoutes)
  .route('/scanner', scannerRoutes)
  .route('/transactions', transactionsRoutes)
  .route('/archive', archiveRoutes)
  .route('/profile', profileRoutes);

export type AppType = typeof app;
export { app };

if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 3001);
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`FOPilot backend listening on http://localhost:${info.port}`);
  });
}
