import { currencyCodeSchema } from '../../shared/index.js';
import { z } from 'zod';

export const ALLOWED_SCANNER_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedScannerMimeType = (typeof ALLOWED_SCANNER_MIME_TYPES)[number];

export const MAX_SCANNER_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const scanJobIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const documentScanStatusSchema = z.enum([
  'pending',
  'processing',
  'completed',
  'failed',
]);

export const extractedLineItemSchema = z.object({
  name: z.string().min(1).max(300),
  quantity: z.number().positive().default(1),
  amountKopiyky: z.number().int(),
});

export const extractedDocumentSchema = z.object({
  occurredAt: z.string().datetime(),
  amountKopiyky: z.number().int().refine((n) => n !== 0, {
    message: 'Extracted amount must be non-zero integer kopiyky',
  }),
  currency: currencyCodeSchema,
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
  lineItems: z.array(extractedLineItemSchema).default([]),
});

export type ExtractedDocument = z.infer<typeof extractedDocumentSchema>;

export function isAllowedScannerMimeType(mime: string): mime is AllowedScannerMimeType {
  return (ALLOWED_SCANNER_MIME_TYPES as readonly string[]).includes(mime);
}
