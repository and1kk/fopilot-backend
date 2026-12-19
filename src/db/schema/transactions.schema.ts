import { bigint, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Общая таблица транзакций для модулей monobank, scanner, transactions, dashboard, archive.
 */
export const transactions = pgTable('transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').notNull(),
  externalId: text('external_id').unique(),
  source: text('source').notNull(), // 'monobank' | 'scanner' | 'manual'
  amountKopiyky: bigint('amount_kopiyky', { mode: 'number' }).notNull(),
  currency: text('currency').notNull().default('UAH'),
  uahEquivalentKopiyky: bigint('uah_equivalent_kopiyky', { mode: 'number' }).notNull(),
  description: text('description').notNull().default(''),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
