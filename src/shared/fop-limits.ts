import { FOP_YEAR_CONFIG } from './fop-year-config.js';
import { assertKopiyky, subtractKopiyky, type Kopiyky } from './money.js';

export type FopGroup = 1 | 2 | 3;

/**
 * Множители годового лимита дохода ФОП относительно минимальной заработной платы (МЗП).
 * НКУ ст. 291.4:
 * - 1 группа: 167 МЗП
 * - 2 группа: 834 МЗП
 * - 3 группа: 1167 МЗП
 */
export const FOP_LIMIT_MZP_MULTIPLIER: Record<FopGroup, number> = {
  1: 167,
  2: 834,
  3: 1167,
};

/**
 * Минимальная заработная плата (в копейках) по годам (из FOP_YEAR_CONFIG).
 */
export const MIN_WAGE_KOPIYKY_BY_YEAR: Record<number, Kopiyky> = Object.fromEntries(
  Object.entries(FOP_YEAR_CONFIG).map(([year, cfg]) => [Number(year), cfg.minWageKopiyky]),
);

export function getFopAnnualLimitKopiyky(group: FopGroup, year: number): Kopiyky {
  const minWage = MIN_WAGE_KOPIYKY_BY_YEAR[year];
  if (minWage === undefined) {
    throw new Error(`Minimum wage is not configured for year ${year}`);
  }
  return assertKopiyky(minWage * FOP_LIMIT_MZP_MULTIPLIER[group]);
}

export type FopLimitAlertLevel = 80 | 90 | 95 | 100 | null;

export interface FopLimitProgress {
  limitKopiyky: Kopiyky;
  usedKopiyky: Kopiyky;
  remainingKopiyky: Kopiyky;
  usagePercent: number;
  alertLevel: FopLimitAlertLevel;
}

export function calculateFopLimitProgress(
  group: FopGroup,
  year: number,
  incomeKopiyky: Kopiyky,
): FopLimitProgress {
  const usedKopiyky = assertKopiyky(incomeKopiyky);
  if (usedKopiyky < 0) {
    throw new RangeError('Income kopiyky cannot be negative');
  }

  const limitKopiyky = getFopAnnualLimitKopiyky(group, year);
  const remainingKopiyky = subtractKopiyky(limitKopiyky, usedKopiyky);
  const usagePercent = Math.floor((usedKopiyky * 1000) / limitKopiyky) / 10;

  // Проверяем пороги перекрёстным умножением целых чисел, чтобы избежать float-ошибок на границах.
  let alertLevel: FopLimitAlertLevel = null;
  if (usedKopiyky >= limitKopiyky) {
    alertLevel = 100;
  } else if (usedKopiyky * 100 >= limitKopiyky * 95) {
    alertLevel = 95;
  } else if (usedKopiyky * 100 >= limitKopiyky * 90) {
    alertLevel = 90;
  } else if (usedKopiyky * 100 >= limitKopiyky * 80) {
    alertLevel = 80;
  }

  return {
    limitKopiyky,
    usedKopiyky,
    remainingKopiyky,
    usagePercent,
    alertLevel,
  };
}
