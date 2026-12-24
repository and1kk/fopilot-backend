import { index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './better-auth.schema';

export const fopProfiles = pgTable(
  'fop_profiles',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    fopGroup: integer('fop_group').notNull().default(3),
    fullName: text('full_name'),
    ipn: text('ipn'),
    iban: text('iban'),
    /** Encrypted Monobank personal X-Token (ciphertext + IV + authTag). Never return raw value in API responses. */
    monobankTokenEncrypted: text('monobank_token_encrypted'),
    telegramChatId: text('telegram_chat_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index('fop_profiles_user_id_idx').on(table.userId)],
);

export type FopProfile = typeof fopProfiles.$inferSelect;
export type NewFopProfile = typeof fopProfiles.$inferInsert;
