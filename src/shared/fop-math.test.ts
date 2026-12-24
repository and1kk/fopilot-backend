import { describe, expect, it } from 'vitest';
import { calculateFopLimitProgress, getFopAnnualLimitKopiyky } from './fop-limits.js';
import { getDefaultFopYear, isSupportedFopYear, SUPPORTED_FOP_YEARS } from './fop-year-config.js';
import { calculateFopTaxes } from './taxes.js';

describe('calculateFopLimitProgress', () => {
  it('computes 2026 Group 3 limit thresholds without float boundary errors', () => {
    const limit = getFopAnnualLimitKopiyky(3, 2026);
    expect(limit).toBe(1_009_104_900);

    // 1 копейка до 80%
    const justBelow80 = calculateFopLimitProgress(3, 2026, 807_283_919);
    expect(justBelow80.alertLevel).toBeNull();
    expect(justBelow80.usagePercent).toBe(79.9);

    // Ровно 80%
    const exact80 = calculateFopLimitProgress(3, 2026, 807_283_920);
    expect(exact80.alertLevel).toBe(80);
    expect(exact80.usagePercent).toBe(80);

    // 90%
    const at90 = calculateFopLimitProgress(3, 2026, 908_194_410);
    expect(at90.alertLevel).toBe(90);
    expect(at90.usagePercent).toBe(90);

    // 95%
    const at95 = calculateFopLimitProgress(3, 2026, 958_649_655);
    expect(at95.alertLevel).toBe(95);
    expect(at95.usagePercent).toBe(95);

    // 1 копейка до 100% не должна округляться до 100
    const justBelow100 = calculateFopLimitProgress(3, 2026, 1_009_104_899);
    expect(justBelow100.alertLevel).toBe(95);
    expect(justBelow100.usagePercent).toBe(99.9);
    expect(justBelow100.remainingKopiyky).toBe(1);

    // Превышение лимита возвращает отрицательный остаток
    const overflow = calculateFopLimitProgress(3, 2026, 1_009_154_900);
    expect(overflow.alertLevel).toBe(100);
    expect(overflow.remainingKopiyky).toBe(-50_000);
  });

  it('rejects negative and non-integer income kopiyky', () => {
    expect(() => calculateFopLimitProgress(3, 2026, -1)).toThrow(RangeError);
    expect(() => calculateFopLimitProgress(3, 2026, 100.5)).toThrow(RangeError);
  });
});

describe('calculateFopTaxes', () => {
  it('calculates 2026 Group 1 fixed monthly taxes (1 month)', () => {
    const result = calculateFopTaxes({
      group: 1,
      year: 2026,
      incomeKopiyky: 10_000_000,
      monthsCount: 1,
    });

    expect(result).toEqual({
      singleTaxKopiyky: 33_280,
      militaryTaxKopiyky: 86_470,
      esvKopiyky: 190_234,
      totalTaxKopiyky: 309_984,
    });
  });

  it('calculates 2026 Group 2 fixed quarterly taxes (3 months)', () => {
    const result = calculateFopTaxes({
      group: 2,
      year: 2026,
      incomeKopiyky: 50_000_000,
      monthsCount: 3,
    });

    expect(result).toEqual({
      singleTaxKopiyky: 518_820,
      militaryTaxKopiyky: 259_410,
      esvKopiyky: 570_702,
      totalTaxKopiyky: 1_348_932,
    });
  });

  it('calculates 2026 Group 3 taxes from income plus quarterly ESV', () => {
    const result = calculateFopTaxes({
      group: 3,
      year: 2026,
      incomeKopiyky: 50_000_000,
      monthsCount: 3,
    });

    expect(result).toEqual({
      singleTaxKopiyky: 2_500_000,
      militaryTaxKopiyky: 500_000,
      esvKopiyky: 570_702,
      totalTaxKopiyky: 3_570_702,
    });
  });

  it('calculates 2025 Group 3 taxes using 2025 minimum wage', () => {
    const result = calculateFopTaxes({
      group: 3,
      year: 2025,
      incomeKopiyky: 10_000_000,
      monthsCount: 1,
    });

    expect(result).toEqual({
      singleTaxKopiyky: 500_000,
      militaryTaxKopiyky: 100_000,
      esvKopiyky: 176_000,
      totalTaxKopiyky: 776_000,
    });
  });

  it('rejects invalid income, invalid monthsCount, and unconfigured year', () => {
    expect(() =>
      calculateFopTaxes({ group: 3, year: 2026, incomeKopiyky: -100, monthsCount: 1 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateFopTaxes({ group: 3, year: 2026, incomeKopiyky: 100.5, monthsCount: 1 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateFopTaxes({ group: 3, year: 2026, incomeKopiyky: 100, monthsCount: -1 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateFopTaxes({ group: 3, year: 2026, incomeKopiyky: 100, monthsCount: 1.5 }),
    ).toThrow(RangeError);
    expect(() =>
      calculateFopTaxes({ group: 3, year: 2030, incomeKopiyky: 100, monthsCount: 1 }),
    ).toThrow(Error);
  });
});

describe('fop-year-config helpers', () => {
  it('derives supported years and safely falls back on unconfigured future year', () => {
    expect(SUPPORTED_FOP_YEARS).toEqual([2025, 2026]);
    expect(isSupportedFopYear(2025)).toBe(true);
    expect(isSupportedFopYear(2026)).toBe(true);
    expect(isSupportedFopYear(2030)).toBe(false);
    expect(isSupportedFopYear(2026.5)).toBe(false);

    expect(getDefaultFopYear(new Date('2026-12-24T00:00:00.000Z'))).toBe(2026);
    expect(getDefaultFopYear(new Date('2027-01-05T00:00:00.000Z'))).toBe(2026);
  });
});
