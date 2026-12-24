import {
  addKopiyky,
  assertKopiyky,
  calculateFopLimitProgress,
  calculateFopTaxes,
  getDefaultFopYear,
  subtractKopiyky,
  type FopGroup,
  type FopLimitProgress,
  type FopTaxesResult,
  type Kopiyky,
} from '../../shared/index.js';
import { and, eq, gte, lt } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { fopProfiles } from '../../db/schema/profile.schema.js';
import { transactions } from '../../db/schema/transactions.schema.js';

export type DashboardPeriod = 'month' | 'quarter' | 'year';

export interface MonthlyBreakdownItem {
  month: number; // 1..12
  incomeKopiyky: Kopiyky;
  expenseKopiyky: Kopiyky;
  netKopiyky: Kopiyky;
}

export interface DashboardTaxReserve extends FopTaxesResult {
  period: DashboardPeriod;
  periodLabel: string;
  monthsCount: number;
  periodIncomeKopiyky: Kopiyky;
}

export interface DashboardSummary {
  year: number;
  fopGroup: FopGroup;
  hasMonobankToken: boolean;
  transactionsCount: number;
  annualIncomeKopiyky: Kopiyky;
  annualExpenseKopiyky: Kopiyky;
  netAnnualKopiyky: Kopiyky;
  limitProgress: FopLimitProgress;
  taxReserve: DashboardTaxReserve;
  monthlyBreakdown: MonthlyBreakdownItem[];
}

function toFopGroup(value: number | undefined): FopGroup {
  if (value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 3;
}

export async function getDashboardSummary(
  userId: string,
  options?: { year?: number; period?: DashboardPeriod; now?: Date },
): Promise<DashboardSummary> {
  const now = options?.now ?? new Date();
  const year = options?.year ?? getDefaultFopYear(now);
  const period = options?.period ?? 'quarter';

  const [profile] = await db
    .select()
    .from(fopProfiles)
    .where(eq(fopProfiles.userId, userId))
    .limit(1);

  const fopGroup = toFopGroup(profile?.fopGroup);
  const hasMonobankToken = Boolean(profile?.monobankTokenEncrypted);

  const yearStart = new Date(Date.UTC(year, 0, 1));
  const nextYearStart = new Date(Date.UTC(year + 1, 0, 1));

  const rows = await db
    .select({
      uahEquivalentKopiyky: transactions.uahEquivalentKopiyky,
      occurredAt: transactions.occurredAt,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        gte(transactions.occurredAt, yearStart),
        lt(transactions.occurredAt, nextYearStart),
      ),
    );

  const monthlyBreakdown: MonthlyBreakdownItem[] = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    incomeKopiyky: 0,
    expenseKopiyky: 0,
    netKopiyky: 0,
  }));

  let annualIncomeKopiyky: Kopiyky = 0;
  let annualExpenseKopiyky: Kopiyky = 0;

  for (const row of rows) {
    const amount = assertKopiyky(row.uahEquivalentKopiyky);
    const monthIndex = row.occurredAt.getUTCMonth();
    const bucket = monthlyBreakdown[monthIndex];
    if (!bucket) continue;

    if (amount > 0) {
      annualIncomeKopiyky = addKopiyky(annualIncomeKopiyky, amount);
      bucket.incomeKopiyky = addKopiyky(bucket.incomeKopiyky, amount);
    } else if (amount < 0) {
      const expense = assertKopiyky(Math.abs(amount));
      annualExpenseKopiyky = addKopiyky(annualExpenseKopiyky, expense);
      bucket.expenseKopiyky = addKopiyky(bucket.expenseKopiyky, expense);
    }
  }

  for (const bucket of monthlyBreakdown) {
    bucket.netKopiyky = subtractKopiyky(bucket.incomeKopiyky, bucket.expenseKopiyky);
  }

  const netAnnualKopiyky = subtractKopiyky(annualIncomeKopiyky, annualExpenseKopiyky);

  const refMonth = year === now.getUTCFullYear() ? now.getUTCMonth() + 1 : 12;

  let monthsCount: number;
  let periodIncomeKopiyky: Kopiyky;
  let periodLabel: string;

  if (period === 'month') {
    monthsCount = 1;
    periodIncomeKopiyky = monthlyBreakdown[refMonth - 1]?.incomeKopiyky ?? 0;
    periodLabel = `${String(refMonth).padStart(2, '0')}.${year}`;
  } else if (period === 'quarter') {
    const quarter = Math.floor((refMonth - 1) / 3) + 1;
    const startIdx = (quarter - 1) * 3;
    monthsCount = 3;
    periodIncomeKopiyky = addKopiyky(
      monthlyBreakdown[startIdx]?.incomeKopiyky ?? 0,
      monthlyBreakdown[startIdx + 1]?.incomeKopiyky ?? 0,
      monthlyBreakdown[startIdx + 2]?.incomeKopiyky ?? 0,
    );
    periodLabel = `Q${quarter} ${year}`;
  } else {
    monthsCount = 12;
    periodIncomeKopiyky = annualIncomeKopiyky;
    periodLabel = `${year} рік`;
  }

  const limitProgress = calculateFopLimitProgress(fopGroup, year, annualIncomeKopiyky);
  const taxes = calculateFopTaxes({
    group: fopGroup,
    year,
    incomeKopiyky: periodIncomeKopiyky,
    monthsCount,
  });

  return {
    year,
    fopGroup,
    hasMonobankToken,
    transactionsCount: rows.length,
    annualIncomeKopiyky,
    annualExpenseKopiyky,
    netAnnualKopiyky,
    limitProgress,
    taxReserve: {
      ...taxes,
      period,
      periodLabel,
      monthsCount,
      periodIncomeKopiyky,
    },
    monthlyBreakdown,
  };
}
