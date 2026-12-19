import type { RequestHandler } from 'msw';

/**
 * MSW handlers для мокирования внешних сервисов (Monobank API, НБУ API, Telegram API).
 */
export const handlers: RequestHandler[] = [];
