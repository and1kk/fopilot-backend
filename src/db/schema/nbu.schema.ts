import { integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/**
 * Кэш официальных курсов валют НБУ по валюте и дате.
 * Курс хранится в целых копейках за 1 единицу валюты (например, 4150 = 41.50 грн за 1 USD).
 */
export const nbuRates = pgTable(
  'nbu_rates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    currency: text('currency').notNull(),
    effectiveDate: text('effective_date').notNull(),
    rateKopiykyPerUnit: integer('rate_kopiyky_per_unit').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('nbu_rates_currency_date_unique_idx').on(table.currency, table.effectiveDate),
  ],
);

export type NbuRateRow = typeof nbuRates.$inferSelect;
export type NewNbuRateRow = typeof nbuRates.$inferInsert;
