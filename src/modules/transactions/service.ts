import type { TransactionDto } from '../../shared/index.js';
import type {
  CreateTransactionInput,
  ListTransactionsQuery,
  UpdateTransactionInput,
} from './schemas.js';
import { and, desc, eq, gte, ilike, lte } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { transactions } from '../../db/schema/transactions.schema.js';
import { assertKopiyky } from '../../shared/index.js'
import { getNbuRate } from '../nbu/index.js';

/**
 * [RED ZONE — Human-First]
 * Все запросы ниже должны строго фильтровать по `userId` (защита от BOLA)
 * и конвертировать USD/EUR в целые копейки через `getNbuRate(currency, occurredAt)`.
 */


function toUahEquivalentKopiyky(amountKopiyky: number, rateKopiykyPerUnit: number): number {
  assertKopiyky(amountKopiyky);
  assertKopiyky(rateKopiykyPerUnit);
  // amountKopiyky / 100 единиц валюты * rateKopiykyPerUnit
  return assertKopiyky(Math.round((amountKopiyky * rateKopiykyPerUnit) / 100));
}

function toTransactionDto(row: typeof transactions.$inferSelect): TransactionDto {
  return {
    id: row.id,
    userId: row.userId,
    externalId: row.externalId,
    description: row.description,
    amountKopiyky: row.amountKopiyky,
    uahEquivalentKopiyky: row.uahEquivalentKopiyky,
    currency: row.currency as TransactionDto['currency'],
    source: row.source as TransactionDto['source'],
    occurredAt: row.occurredAt.toISOString(),
  }
}
export async function listTransactions(
  _userId: string,
  _query: ListTransactionsQuery,
): Promise<TransactionDto[]> {
  // TODO(Red Zone): SELECT из `transactions` с обязательным WHERE userId = _userId
  // + опциональные фильтры: from/to (occurredAt), currency, source, search (ilike description).
  let conditions = [eq(transactions.userId, _userId)]
  if (_query.currency) conditions.push(eq(transactions.currency, _query.currency))
  if (_query.source) conditions.push(eq(transactions.source, _query.source))
  if (_query.from) conditions.push(gte(transactions.occurredAt, new Date(_query.from)))
  if (_query.to) conditions.push(lte(transactions.occurredAt, new Date(_query.to)))
  if (_query.search) conditions.push(ilike(transactions.description, `%${_query.search}%`))

  const data = await db.select().from(transactions).where(and(...conditions)).orderBy(desc(transactions.occurredAt))

  return data.map(toTransactionDto)
}

export async function createTransaction(
  _userId: string,
  _input: CreateTransactionInput,
): Promise<TransactionDto> {
  // TODO(Red Zone): получить курс через getNbuRate(input.currency, new Date(input.occurredAt)),
  // пересчитать uahEquivalentKopiyky в целых копейках (assertKopiyky),
  // выполнить INSERT с userId = _userId и вернуть созданную запись.
  const occurredAt = new Date(_input.occurredAt)
  const { rateKopiykyPerUnit } = await getNbuRate(_input.currency, occurredAt)
  const uahEquivalentKopiyky = toUahEquivalentKopiyky(_input.amountKopiyky, rateKopiykyPerUnit)

  const [created] = await db.insert(transactions).values({ userId: _userId, externalId: null, description: _input.description, amountKopiyky: _input.amountKopiyky, currency: _input.currency, occurredAt, uahEquivalentKopiyky, source: _input.source }).returning()
  if (!created) throw new Error('Failed to create transaction')
  return toTransactionDto(created)
}

export async function updateTransaction(
  _userId: string,
  _id: string,
  _input: UpdateTransactionInput,
): Promise<TransactionDto | null> {
  // TODO(Red Zone): найти запись по (id AND userId) — защита от BOLA.
  // Если не найдена — вернуть null.
  // Если изменились amountKopiyky / currency / occurredAt — пересчитать uahEquivalentKopiyky через getNbuRate.
  // Выполнить UPDATE с WHERE (id AND userId).
  const [existing] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, _id), eq(transactions.userId, _userId)))

  if (!existing) return null
  const nextAmount = _input.amountKopiyky ?? existing.amountKopiyky
  const nextCurrency = (_input.currency ?? existing.currency) as TransactionDto['currency']
  const nextOccurredAt = _input.occurredAt ? new Date(_input.occurredAt) : existing.occurredAt
  const nextDescription = _input.description ?? existing.description

  if (
    nextAmount === existing.amountKopiyky &&
    nextCurrency === existing.currency &&
    nextOccurredAt.getTime() === existing.occurredAt.getTime() &&
    nextDescription === existing.description
  ) {
    return toTransactionDto(existing)
  }

  let nextUahEquivalentKopiyky = existing.uahEquivalentKopiyky;
  if (_input.amountKopiyky !== undefined || _input.currency !== undefined || _input.occurredAt !== undefined) {
    const { rateKopiykyPerUnit } = await getNbuRate(nextCurrency, nextOccurredAt)
    nextUahEquivalentKopiyky = toUahEquivalentKopiyky(nextAmount, rateKopiykyPerUnit)
  }

  const [updated] = await db
    .update(transactions)
    .set({ 
      amountKopiyky: nextAmount, 
      currency: nextCurrency,
      occurredAt: nextOccurredAt, 
      description: nextDescription, 
      uahEquivalentKopiyky: nextUahEquivalentKopiyky 
    })
    .where(and(eq(transactions.id, _id), eq(transactions.userId, _userId)))
    .returning()

  return updated ? toTransactionDto(updated) : null
}

export async function deleteTransaction(
  _userId: string,
  _id: string,
): Promise<boolean> {
  // TODO(Red Zone): выполнить DELETE с WHERE (id AND userId) и вернуть true, если строка удалена.
  const deleted = await db
    .delete(transactions)
    .where(and(eq(transactions.id, _id), eq(transactions.userId, _userId)))
    .returning({ id: transactions.id })

  return deleted.length > 0
}
