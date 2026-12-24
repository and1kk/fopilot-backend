import { FOP_YEAR_CONFIG, type FopTaxRates } from './fop-year-config.js';
import { addKopiyky, assertKopiyky, percentageKopiyky, type Kopiyky } from './money.js';
import { MIN_WAGE_KOPIYKY_BY_YEAR, type FopGroup } from './fop-limits.js';

export type { FopTaxRates };

/**
 * Прожиточный минимум для трудоспособных лиц (в копейках) по годам (из FOP_YEAR_CONFIG).
 */
export const SUBSISTENCE_MIN_KOPIYKY_BY_YEAR: Record<number, Kopiyky> = Object.fromEntries(
  Object.entries(FOP_YEAR_CONFIG).map(([year, cfg]) => [Number(year), cfg.subsistenceMinKopiyky]),
);

/**
 * Процентные ставки налогов ФОП (1–3 группы без ПДВ) по годам (из FOP_YEAR_CONFIG).
 */
export const FOP_TAX_RATES_BY_YEAR: Record<number, FopTaxRates> = Object.fromEntries(
  Object.entries(FOP_YEAR_CONFIG).map(([year, cfg]) => [Number(year), cfg.rates]),
);

export interface CalculateFopTaxesInput {
  group: FopGroup;
  year: number;
  incomeKopiyky: Kopiyky;
  monthsCount: number;
}

export interface FopTaxesResult {
  singleTaxKopiyky: Kopiyky;
  militaryTaxKopiyky: Kopiyky;
  esvKopiyky: Kopiyky;
  totalTaxKopiyky: Kopiyky;
}

export function calculateFopTaxes(input: CalculateFopTaxesInput): FopTaxesResult {
  // 1. Проверки входных данных и получение показателей за нужный год.
  const incomeKopiyky = assertKopiyky(input.incomeKopiyky);
  if (incomeKopiyky < 0) {
    throw new RangeError('Income kopiyky cannot be negative');
  }
  if (!Number.isSafeInteger(input.monthsCount) || input.monthsCount < 0) {
    throw new RangeError('Months count must be a safe integer >= 0');
  }

  const minWage = MIN_WAGE_KOPIYKY_BY_YEAR[input.year];
  const subsistenceMin = SUBSISTENCE_MIN_KOPIYKY_BY_YEAR[input.year];
  const rates = FOP_TAX_RATES_BY_YEAR[input.year];

  if (minWage === undefined) {
    throw new Error(`Minimum wage is not configured for year ${input.year}`);
  }
  if (subsistenceMin === undefined) {
    throw new Error(`Subsistence minimum is not configured for year ${input.year}`);
  }
  if (rates === undefined) {
    throw new Error(`Tax rates are not configured for year ${input.year}`);
  }

  // 2. ЄСВ одинаков для всех групп: % от минималки за месяц * кол-во месяцев.
  const esvKopiyky = assertKopiyky(
    percentageKopiyky(minWage, rates.esvPercent) * input.monthsCount,
  );

  // 3. ЄП и ВЗ зависят от группы ФОП.
  // Для 1–2 групп они фиксированы в месяц; для 3 группы — процент от дохода.
  let singleTaxKopiyky: Kopiyky;
  let militaryTaxKopiyky: Kopiyky;

  switch (input.group) {
    case 1:
      singleTaxKopiyky = assertKopiyky(
        percentageKopiyky(subsistenceMin, rates.group1SingleTaxPercent) * input.monthsCount,// фиксированная ставка для 1 группы
      );
      militaryTaxKopiyky = assertKopiyky(
        percentageKopiyky(minWage, rates.group12MilitaryTaxPercent) * input.monthsCount,//
      );
      break;
    case 2:
      singleTaxKopiyky = assertKopiyky(
        percentageKopiyky(minWage, rates.group2SingleTaxPercent) * input.monthsCount,
      );
      militaryTaxKopiyky = assertKopiyky(
        percentageKopiyky(minWage, rates.group12MilitaryTaxPercent) * input.monthsCount,
      );
      break;
    case 3:
      singleTaxKopiyky = percentageKopiyky(incomeKopiyky, rates.group3SingleTaxPercent);
      militaryTaxKopiyky = percentageKopiyky(incomeKopiyky, rates.group3MilitaryTaxPercent);
      break;
  }

  // 4. Сумма всех трёх налогов в целых копейках.
  const totalTaxKopiyky = addKopiyky(singleTaxKopiyky, militaryTaxKopiyky, esvKopiyky);

  return {
    singleTaxKopiyky,
    militaryTaxKopiyky,
    esvKopiyky,
    totalTaxKopiyky,
  };
}
