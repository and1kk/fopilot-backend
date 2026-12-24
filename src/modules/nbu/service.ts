import { assertKopiyky, uahToKopiyky, type CurrencyCode } from '../../shared/index.js';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { nbuRates } from '../../db/schema/nbu.schema.js';

export interface NbuRate {
  currency: CurrencyCode;
  /** Курс в копейках за 1 единицу валюты (например, 4150 = 41.50 грн за 1 USD). */
  rateKopiykyPerUnit: number;
  /** Дата курса в формате YYYY-MM-DD. */
  effectiveDate: string;
}

const NBU_API_URL = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange';
const NBU_TIMEOUT_MS = 8_000;

const nbuApiItemSchema = z.object({
  r030: z.number(),
  txt: z.string(),
  rate: z.number().positive(),
  cc: z.string(),
  exchangedate: z.string(),
});

const nbuApiResponseSchema = z.array(nbuApiItemSchema);

function toIsoDate(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date');
  }
  return date.toISOString().slice(0, 10);
}

function toNbuDateParam(isoDate: string): string {
  return isoDate.replaceAll('-', '');
}

/**
 * Получает официальный курс НБУ за указанную дату:
 * 1) для UAH мгновенно возвращает 100 копеек без запросов к БД и API;
 * 2) проверяет кэш в PostgreSQL (`nbu_rates`);
 * 3) при промахе запрашивает NBU Open API, валидирует Zod, конвертирует в целые копейки
 *    через `uahToKopiyky` и сохраняет в кэш с `onConflictDoNothing`.
 */
export async function getNbuRate(currency: CurrencyCode, date: Date): Promise<NbuRate> {
  const effectiveDate = toIsoDate(date);

  if (currency === 'UAH') {
    return {
      currency: 'UAH',
      rateKopiykyPerUnit: 100,
      effectiveDate,
    };
  }

  const [cached] = await db
    .select()
    .from(nbuRates)
    .where(and(eq(nbuRates.currency, currency), eq(nbuRates.effectiveDate, effectiveDate)))
    .limit(1);

  if (cached) {
    return {
      currency,
      rateKopiykyPerUnit: assertKopiyky(cached.rateKopiykyPerUnit),
      effectiveDate: cached.effectiveDate,//effectiveDate — это дата, на которую был установлен курс валюты. Она хранится в формате YYYY-MM-DD и используется для идентификации конкретного курса в кэше и при запросе к API НБУ.
    };
  }

  const url = `${NBU_API_URL}?valcode=${currency}&date=${toNbuDateParam(effectiveDate)}&json`;
  const response = await fetch(url, { signal: AbortSignal.timeout(NBU_TIMEOUT_MS) });//AbortSignal.timeout(NBU_TIMEOUT_MS) — это способ создать сигнал прерывания для fetch-запроса, который автоматически отменяет запрос, если он не завершился в течение указанного времени (в данном случае 8000 миллисекунд или 8 секунд). Это помогает избежать зависания приложения при медленных или недоступных сетевых соединениях.

  if (!response.ok) {
    throw new Error(`NBU API error: HTTP ${response.status}`);
  }

  const rawJson: unknown = await response.json();
  const parsed = nbuApiResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error('Invalid NBU API response payload');
  }

  const entry = parsed.data.find((item) => item.cc.toUpperCase() === currency) ?? parsed.data[0];

  if (!entry) {
    throw new Error(`NBU rate not found for ${currency} on ${effectiveDate}`);
  }

  const rateKopiykyPerUnit = uahToKopiyky(entry.rate);

  await db
    .insert(nbuRates)
    .values({
      currency,
      effectiveDate,
      rateKopiykyPerUnit,
    })
    .onConflictDoNothing({ target: [nbuRates.currency, nbuRates.effectiveDate] });

  return {
    currency,
    rateKopiykyPerUnit,
    effectiveDate,
  };
}
