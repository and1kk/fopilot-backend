import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { executeDocumentScanJob, inngest } from '../../inngest/index.js';
import { authMiddleware, type AuthVariables } from '../auth/middleware.js';
import {
  ALLOWED_SCANNER_MIME_TYPES,
  MAX_SCANNER_FILE_BYTES,
  isAllowedScannerMimeType,
  scanJobIdParamSchema,
} from './schemas.js';
import { createScanDocumentJob, getScanDocumentJob } from './service.js';

export const scannerRoutes = new Hono<{ Variables: AuthVariables }>()
  .get('/health', (c) => c.json({ module: 'scanner', status: 'ok' }))
  .use('*', authMiddleware)
  .post('/upload', async (c) => {
    const userId = c.get('user').id;
    const body = await c.req.parseBody();
    const file = body['file'];

    if (!(file instanceof File)) {
      return c.json({ error: 'Missing multipart field "file"' }, 400);
    }

    if (file.size <= 0) {
      return c.json({ error: 'Uploaded file is empty' }, 400);
    }

    if (file.size > MAX_SCANNER_FILE_BYTES) {
      return c.json(
        {
          error: `File exceeds maximum size of ${MAX_SCANNER_FILE_BYTES / (1024 * 1024)} MB`,
        },
        413,
      );
    }

    if (!isAllowedScannerMimeType(file.type)) {
      return c.json(
        {
          error: `Unsupported file type "${file.type}". Allowed: ${ALLOWED_SCANNER_MIME_TYPES.join(', ')}`,
        },
        415,
      );
    }

    const document = await createScanDocumentJob(userId, {
      name: file.name || 'receipt',
      mimeType: file.type,
      sizeBytes: file.size,
    });

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const eventData = {
      jobId: document.id,
      userId,
      fileName: document.fileName,
      mimeType: file.type,
      fileBase64: fileBuffer.toString('base64'),
    };

    if (process.env.INNGEST_EVENT_KEY) {
      await inngest.send({
        name: 'scanner/document.uploaded',
        data: eventData,
      });
    } else {
      // Локальний dev-режим без Inngest Cloud: запускаємо обробку асинхронно після 202
      setTimeout(() => {
        void executeDocumentScanJob(eventData);
      }, 300);
    }

    return c.json({ jobId: document.id, document }, 202);
  })
  .get('/jobs/:id', zValidator('param', scanJobIdParamSchema), async (c) => {
    const userId = c.get('user').id;
    const { id } = c.req.valid('param');
    const document = await getScanDocumentJob(userId, id);

    if (!document) {
      return c.json({ error: 'Scan job not found' }, 404);
    }


    return c.json({ document });
  })
  .get('/jobs/:id/stream', zValidator('param', scanJobIdParamSchema), async (c) => {
    const userId = c.get('user').id;
    const { id } = c.req.valid('param');
    const document = await getScanDocumentJob(userId, id);

    if (!document) {
      return c.json({ error: 'Scan job not found' }, 404);
    }
    return streamSSE(c, async (stream) => {
      let current = document

      for (let i = 0; i < 60; i++) {
        await stream.writeSSE({
          event: 'status', data: JSON
            .stringify({ jobId: current.id, status: current.status, transactionId: current.transactionId, errorMessage: current.errorMessage })
        })
        if (current.status === 'completed' || current.status === 'failed') {
          break
        }
        await stream.sleep(1000)
        const next = await getScanDocumentJob(userId, id)
        if (!next) {
          break
        } else {
          current = next
        }
      }
    })
  });
