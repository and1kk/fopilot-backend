import type { Kopiyky } from './money.js';

export interface FopTaxRates {
  esvPercent: number;
  group1SingleTaxPercent: number;
  group2SingleTaxPercent: number;
  group12MilitaryTaxPercent: number;
  group3SingleTaxPercent: number;
  group3MilitaryTaxPercent: number;
}

export interface FopYearConfig {
  /** Минимальная заработная плата (в копейках) на 1 января года. */
  minWageKopiyky: Kopiyky;
  /** Прожиточный минимум для трудоспособных лиц (в копейках) на 1 января года. */
  subsistenceMinKopiyky: Kopiyky;
  /** Процентные ставки налогов ФОП (1–3 группы без ПДВ). */
  rates: FopTaxRates;
}

/**
 * Единый источник правды по всем годовым показателям ФОП (МЗП, ПМ, ставки).
 * Чтобы добавить новый год (например, 2027), достаточно дописать одну запись сюда —
 * валидация бэкенда, дефолтный год и кнопки на фронтенде обновятся автоматически.
 */
export const FOP_YEAR_CONFIG: Record<number, FopYearConfig> = {
  2025: {
    minWageKopiyky: 800_000, // 8 000.00 грн
    subsistenceMinKopiyky: 302_800, // 3 028.00 грн
    rates: {
      esvPercent: 22,
      group1SingleTaxPercent: 10,
      group2SingleTaxPercent: 20,
      group12MilitaryTaxPercent: 10,
      group3SingleTaxPercent: 5,
      group3MilitaryTaxPercent: 1,
    },
  },
  2026: {
    minWageKopiyky: 864_700, // 8 647.00 грн
    subsistenceMinKopiyky: 332_800, // 3 328.00 грн
    rates: {
      esvPercent: 22,
      group1SingleTaxPercent: 10,
      group2SingleTaxPercent: 20,
      group12MilitaryTaxPercent: 10,
      group3SingleTaxPercent: 5,
      group3MilitaryTaxPercent: 1,
    },
  },
};

export const SUPPORTED_FOP_YEARS: readonly number[] = Object.keys(FOP_YEAR_CONFIG)
  .map(Number)
  .sort((a, b) => a - b);

export function isSupportedFopYear(year: number): boolean {
  return Number.isSafeInteger(year) && Object.hasOwn(FOP_YEAR_CONFIG, year);
}

/**
 * Возвращает текущий год, если он настроен в FOP_YEAR_CONFIG;
 * иначе безопасно падает на последний доступный год (чтобы приложение не упало 1 января).
 */
export function getDefaultFopYear(now: Date = new Date()): number {
  const currentYear = now.getUTCFullYear();
  if (isSupportedFopYear(currentYear)) {
    return currentYear;
  }
  const latestYear = SUPPORTED_FOP_YEARS[SUPPORTED_FOP_YEARS.length - 1];
  if (latestYear === undefined) {
    throw new Error('FOP_YEAR_CONFIG must contain at least one year');
  }
  return latestYear;
}
