import type { CurrencyCode } from '../../shared/index.js';

export interface NbuRate {
  currency: CurrencyCode;
  /** Курс в копейках за 1 единицу валюты (например, 4150 = 41.50 грн за 1 USD). */
  rateKopiykyPerUnit: number;
  /** Дата курса в формате YYYY-MM-DD. */
  effectiveDate: string;
}

const STUB_RATES_KOPIYKY_PER_UNIT: Record<CurrencyCode, number> = {
  UAH: 100,
  USD: 4150,
  EUR: 4480,
};

/**
 * Временный стаб Phase 0 вместо реального NBU Open API.
 * В Phase 2 будет заменён на запрос к API НБУ с кэшированием в PostgreSQL.
 */
export async function getNbuRate(currency: CurrencyCode, date: Date): Promise<NbuRate> {
  return {
    currency,
    rateKopiykyPerUnit: STUB_RATES_KOPIYKY_PER_UNIT[currency],
    effectiveDate: date.toISOString().slice(0, 10),
  };
}
