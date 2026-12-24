import { kopiykyToUah } from '../../shared/index.js';
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthVariables } from '../auth/middleware.js';
import { listUserDocuments } from '../scanner/service.js';
import { listTransactions } from '../transactions/service.js';

const exportCsvQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export const archiveRoutes = new Hono<{ Variables: AuthVariables }>()
  .get('/health', (c) => c.json({ module: 'archive', status: 'ok' }))
  .use('*', authMiddleware)
  .get('/documents', async (c) => {
    const userId = c.get('user').id;
    const items = await listUserDocuments(userId);
    return c.json({ items });
  })
  .get('/export/csv', zValidator('query', exportCsvQuerySchema), async (c) => {
    const userId = c.get('user').id;
    const query = c.req.valid('query');
    const items = await listTransactions(userId, query);

    const header = [
      'Дата',
      'Опис',
      'Джерело',
      'Сума',
      'Валюта',
      'Еквівалент НБУ (UAH)',
    ].join(',');

    const rows = items.map((tx) =>
      [
        tx.occurredAt,
        tx.description,
        tx.source,
        kopiykyToUah(tx.amountKopiyky).toFixed(2),
        tx.currency,
        kopiykyToUah(tx.uahEquivalentKopiyky).toFixed(2),
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    // UTF-8 BOM для коректного відображення кирилиці в Excel
    const csv = `\uFEFF${[header, ...rows].join('\r\n')}\r\n`;

    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="fopilot-transactions.csv"',
      },
    });
  });
