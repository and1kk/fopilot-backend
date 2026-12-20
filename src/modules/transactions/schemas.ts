import { currencyCodeSchema, transactionSourceSchema } from '../../shared/index.js';
import { z } from 'zod';

export const transactionIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const listTransactionsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  currency: currencyCodeSchema.optional(),
  source: transactionSourceSchema.optional(),
  search: z.string().trim().min(1).max(200).optional(),
});

export const createTransactionSchema = z.object({
  source: transactionSourceSchema.default('manual'),
  amountKopiyky: z.number().int().refine((n) => n !== 0, {
    message: 'Amount must be non-zero integer kopiyky',
  }),
  currency: currencyCodeSchema.default('UAH'),
  description: z.string().trim().max(500).default(''),
  occurredAt: z.string().datetime(),
});

export const updateTransactionSchema = z
  .object({
    amountKopiyky: z
      .number()
      .int()
      .refine((n) => n !== 0, {
        message: 'Amount must be non-zero integer kopiyky',
      })
      .optional(),
    currency: currencyCodeSchema.optional(),
    description: z.string().trim().max(500).optional(),
    occurredAt: z.string().datetime().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export type TransactionIdParam = z.infer<typeof transactionIdParamSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
