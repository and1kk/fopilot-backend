import { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { HttpResponse, http } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { mockServer } from '../../tests/mocks/server.js';

interface CachedRate {
  currency: string;
  effectiveDate: string;
  rateKopiykyPerUnit: number;
}

const { cache, selectSpy, insertSpy } = vi.hoisted(() => {
  const store = new Map<string, CachedRate>();
  const key = (currency: string, date: string) => `${currency}:${date}`;

  const selectFn = vi.fn(() => ({
    from: () => ({
      where: (condition: SQL) => ({
        limit: async () => {
          const { params } = new PgDialect().sqlToQuery(condition);
          const [currency, effectiveDate] = params;
          if (typeof currency === 'string' && typeof effectiveDate === 'string') {
            const entry = store.get(key(currency, effectiveDate));
            return entry ? [entry] : [];
          }
          return [];
        },
      }),
    }),
  }));

  const insertFn = vi.fn(() => ({
    values: (row: CachedRate) => ({
      onConflictDoNothing: async () => {
        const entryKey = key(row.currency, row.effectiveDate);
        if (!store.has(entryKey)) {
          store.set(entryKey, row);
        }
        return [];
      },
    }),
  }));

  return {
    cache: store,
    selectSpy: selectFn,
    insertSpy: insertFn,
  };
});

vi.mock('../../db/index.js', () => ({
  db: {
    select: selectSpy,
    insert: insertSpy,
  },
}));

import { nbuRoutes } from './routes.js';
import { getNbuRate } from './service.js';

describe('nbu service and routes', () => {
  beforeAll(() => {
    mockServer.listen({ onUnhandledRequest: 'error' });
  });

  afterEach(() => {
    mockServer.resetHandlers();
    cache.clear();
    selectSpy.mockClear();
    insertSpy.mockClear();
  });

  afterAll(() => {
    mockServer.close();
  });

  it('returns 100 kopiyky for UAH without DB or HTTP calls', async () => {
    const rate = await getNbuRate('UAH', new Date('2026-12-20T12:00:00.000Z'));

    expect(rate).toEqual({
      currency: 'UAH',
      rateKopiykyPerUnit: 100,
      effectiveDate: '2026-12-20',
    });
    expect(selectSpy).not.toHaveBeenCalled();
    expect(insertSpy).not.toHaveBeenCalled();
  });

  it('fetches USD rate from NBU API on cache miss and caches exact kopiyky', async () => {
    const rate = await getNbuRate('USD', new Date('2026-12-20T00:00:00.000Z'));

    expect(rate).toEqual({
      currency: 'USD',
      rateKopiykyPerUnit: 4150,
      effectiveDate: '2026-12-20',
    });
    expect(selectSpy).toHaveBeenCalledTimes(1);
    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(cache.get('USD:2026-12-20')?.rateKopiykyPerUnit).toBe(4150);
  });

  it('returns cached rate on subsequent call without hitting NBU API', async () => {
    const first = await getNbuRate('USD', new Date('2026-12-20T00:00:00.000Z'));
    expect(first.rateKopiykyPerUnit).toBe(4150);

    mockServer.use(
      http.get('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange', () =>
        HttpResponse.json({ error: 'Upstream unavailable' }, { status: 500 }),
      ),
    );

    const second = await getNbuRate('USD', new Date('2026-12-20T00:00:00.000Z'));
    expect(second).toEqual({
      currency: 'USD',
      rateKopiykyPerUnit: 4150,
      effectiveDate: '2026-12-20',
    });
    expect(insertSpy).toHaveBeenCalledTimes(1);
  });

  it('returns 200 with EUR rate from GET /rate', async () => {
    const res = await nbuRoutes.request('/rate?currency=EUR&date=2026-12-20');

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      rate: {
        currency: 'EUR',
        rateKopiykyPerUnit: 4480,
        effectiveDate: '2026-12-20',
      },
    });
  });

  it('rejects invalid calendar date and invalid currency with 400', async () => {
    const badDateRes = await nbuRoutes.request('/rate?currency=USD&date=2026-02-31');
    expect(badDateRes.status).toBe(400);
    expect(await badDateRes.json()).toEqual({ error: 'Invalid calendar date' });

    const badCurrencyRes = await nbuRoutes.request('/rate?currency=GBP&date=2026-12-20');
    expect(badCurrencyRes.status).toBe(400);
  });
});
