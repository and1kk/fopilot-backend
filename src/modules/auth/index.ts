import { Hono } from 'hono';
import { auth, type AuthSession } from './auth.js';
import {authMiddleware, type AuthVariables} from './middleware.js';
export const authRoutes = new Hono() //Hono это фреймворк для создания веб-приложений на TypeScript/JavaScript, похожий на Express.js, но более лёгкий и быстрый
  .get('/health', (c) => c.json({ module: 'auth', status: 'ok' }))
  // .on() ловит GET и POST на любом подпути /api/auth/* и отдаёт сырой Web Request (c.req.raw) в Better Auth
  .on(['GET', 'POST'], '/*', (c) => auth.handler(c.req.raw)); // эта строка говорит что все GET и POST запросы на пути /api/auth/* будут обрабатываться функцией auth.handler, которая является частью Better Auth и отвечает за аутентификацию и авторизацию пользователей

export { auth, type AuthSession, authMiddleware, type AuthVariables };
