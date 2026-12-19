import { z } from 'zod';

export const currencyCodeSchema = z.enum(['UAH', 'USD', 'EUR']);
export type CurrencyCode = z.infer<typeof currencyCodeSchema>;

export const transactionSourceSchema = z.enum(['monobank', 'scanner', 'manual']);
export type TransactionSource = z.infer<typeof transactionSourceSchema>;

export const transactionSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().min(1),
  externalId: z.string().min(1).nullable().optional(),
  source: transactionSourceSchema,
  amountKopiyky: z.number().int(),
  currency: currencyCodeSchema,
  uahEquivalentKopiyky: z.number().int(),
  description: z.string().max(500).default(''),
  occurredAt: z.string().datetime(),
});

export type TransactionDto = z.infer<typeof transactionSchema>;
