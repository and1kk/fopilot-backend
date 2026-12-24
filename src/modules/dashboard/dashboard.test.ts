import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface MockProfile {
  userId: string;
  fopGroup: number;
  monobankTokenEncrypted: string | null;
}

interface MockTransaction {
  userId: string;
  uahEquivalentKopiyky: number;
  occurredAt: Date;
}

const { profiles, txs, selectSpy } = vi.hoisted(() => {
  const profileStore: MockProfile[] = [];
  const txStore: MockTransaction[] = [];

  const selectFn = vi.fn((projection?: Record<string, unknown>) => ({
    from: (table: unknown) => {
      const isProfileQuery = projection === undefined;
      const whereHandler = (condition: SQL) => {
        const { params } = new PgDialect().sqlToQuery(condition);
        if (isProfileQuery) {
          const userId = params[0];
          const matched = profileStore.filter((p) => p.userId === userId);
          return {
            limit: async (n: number) => matched.slice(0, n),
          };
        }

        const [userId, startRaw, endRaw] = params;
        const start = startRaw ? new Date(String(startRaw)) : null;
        const end = endRaw ? new Date(String(endRaw)) : null;

        return Promise.resolve(
          txStore.filter((tx) => {
            if (tx.userId !== userId) return false;
            if (start && tx.occurredAt < start) return false;
            if (end && tx.occurredAt >= end) return false;
            return true;
          }),
        );
      };

      void table;
      return { where: whereHandler };
    },
  }));

  return {
    profiles: profileStore,
    txs: txStore,
    selectSpy: selectFn,
  };
});

vi.mock('../auth/auth.js', () => ({
  auth: {
    api: {
      getSession: vi.fn(async ({ headers }: { headers: Headers }) => {
        const userId = headers.get('x-test-user-id');
        if (!userId) return null;
        return {
          user: { id: userId },
          session: { id: 'test-session' },
        };
      }),
    },
  },
}));

vi.mock('../../db/index.js', () => ({
  db: {
    select: selectSpy,
  },
}));

import { dashboardRoutes } from './routes.js';
import type { DashboardSummary } from './service.js';

describe('dashboardRoutes', () => {
  beforeEach(() => {
    profiles.length = 0;
    txs.length = 0;
    selectSpy.mockClear();
  });

  it('returns 401 without session header', async () => {
    const res = await dashboardRoutes.request('/');
    expect(res.status).toBe(401);
  });

  it('aggregates annual income, expenses, limit progress, and Q4 tax reserve in kopiykas', async () => {
    profiles.push({
      userId: 'user-a',
      fopGroup: 3,
      monobankTokenEncrypted: 'enc-token',
    });

    txs.push(
      {
        userId: 'user-a',
        uahEquivalentKopiyky: 50_000_000,
        occurredAt: new Date('2026-10-15T10:00:00.000Z'),
      },
      {
        userId: 'user-a',
        uahEquivalentKopiyky: -5_000_000,
        occurredAt: new Date('2026-11-20T12:00:00.000Z'),
      },
    );

    const res = await dashboardRoutes.request('/?year=2026&period=quarter', {
      headers: { 'x-test-user-id': 'user-a' },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as { summary: DashboardSummary };
    const { summary } = body;

    expect(summary.fopGroup).toBe(3);
    expect(summary.hasMonobankToken).toBe(true);
    expect(summary.transactionsCount).toBe(2);
    expect(summary.annualIncomeKopiyky).toBe(50_000_000);
    expect(summary.annualExpenseKopiyky).toBe(5_000_000);
    expect(summary.netAnnualKopiyky).toBe(45_000_000);
    // Расходы не уменьшают использованный годовой лимит ФОП
    expect(summary.limitProgress.usedKopiyky).toBe(50_000_000);
    expect(summary.taxReserve.totalTaxKopiyky).toBe(3_570_702);
    expect(summary.monthlyBreakdown).toHaveLength(12);
    expect(summary.monthlyBreakdown[9]?.incomeKopiyky).toBe(50_000_000);
    expect(summary.monthlyBreakdown[10]?.expenseKopiyky).toBe(5_000_000);
  });

  it('isolates dashboard metrics strictly by authenticated userId (BOLA protection)', async () => {
    txs.push({
      userId: 'user-a',
      uahEquivalentKopiyky: 25_000_000,
      occurredAt: new Date('2026-06-10T10:00:00.000Z'),
    });

    const res = await dashboardRoutes.request('/?year=2026&period=year', {
      headers: { 'x-test-user-id': 'user-b' },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as { summary: DashboardSummary };
    expect(body.summary.annualIncomeKopiyky).toBe(0);
    expect(body.summary.transactionsCount).toBe(0);
  });
});
