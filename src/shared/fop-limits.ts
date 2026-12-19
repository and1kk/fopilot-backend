import type { Kopiyky } from './money.js';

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
 * Минимальная заработная плата (в копейках) по годам.
 */
export const MIN_WAGE_KOPIYKY_BY_YEAR: Record<number, Kopiyky> = {
  2025: 800_000, // 8 000.00 грн
  2026: 864_700, // 8 647.00 грн (ориентир, обновляется по закону о Госбюджете)
};

export function getFopAnnualLimitKopiyky(group: FopGroup, year: number): Kopiyky {
  const minWage = MIN_WAGE_KOPIYKY_BY_YEAR[year];
  if (minWage === undefined) {
    throw new Error(`Minimum wage is not configured for year ${year}`);
  }
  return minWage * FOP_LIMIT_MZP_MULTIPLIER[group];
}
