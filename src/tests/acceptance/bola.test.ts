import { beforeEach, describe, expect, it, vi } from 'vitest';

type TransactionInput = {
    amountKopiyky: number;
    currency: string;
    description?: string;
    occurredAt: string;
};

type StoredTransaction = TransactionInput & {
    id: string;
    userId: string;
};

const { store } = vi.hoisted(() => ({
    store: [] as StoredTransaction[],
}));

vi.mock('../../modules/auth/auth.js', () => ({
    auth: {
        api: {
            getSession: vi.fn(async ({ headers }: { headers: Headers }) => {
                const userId = headers.get('x-test-user-id');
                if (!userId) {
                    return null;
                }
                return {
                    user: { id: userId },
                    session: { id: 'test-session' },
                };
            }),
        },
    },
}));

vi.mock('../../modules/transactions/service.js', () => ({
    createTransaction: vi.fn(async (userId: string, input: TransactionInput) => {
        const record: StoredTransaction = {
            id: crypto.randomUUID(),
            userId,
            ...input,
        };
        store.push(record);
        return record;
    }),

    listTransactions: vi.fn(async (userId: string) => {
        return store.filter((t) => t.userId === userId);
    }),

    updateTransaction: vi.fn(
        async (userId: string, id: string, input: Partial<TransactionInput>) => {
            const index = store.findIndex((t) => t.id === id && t.userId === userId);
            if (index === -1) {
                return null;
            }
            const current = store[index];
            if (!current) return null;
            const updated: StoredTransaction = {
                ...current,
                amountKopiyky: input.amountKopiyky ?? current.amountKopiyky,
                currency: input.currency ?? current.currency,
                description: input.description ?? current.description,
                occurredAt: input.occurredAt ?? current.occurredAt,
            };
            store[index] = updated;
            return updated;
        },
    ),

    deleteTransaction: vi.fn(async (userId: string, id: string) => {
        const index = store.findIndex((t) => t.id === id && t.userId === userId);
        if (index === -1) {
            return false;
        }
        store.splice(index, 1);
        return true;
    }),
}));

import { transactionsRoutes } from '../../modules/transactions/routes.js';

const sampleTransaction = (): TransactionInput => ({
    amountKopiyky: 10000,
    currency: 'UAH',
    description: 'Secret',
    occurredAt: new Date().toISOString(),
});

async function createTransactionAs(userId: string) {
    const res = await transactionsRoutes.request('/', {
        method: 'POST',
        headers: {
            'x-test-user-id': userId,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(sampleTransaction()),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { item: { id: string } };
    expect(body.item.id).toBeTruthy();
    return body.item.id;
}

describe('transactionsRoutes BOLA acceptance', () => {
    beforeEach(() => {
        store.length = 0;
    });

    it('returns 401 without session header', async () => {
        const res = await transactionsRoutes.request('/');
        expect(res.status).toBe(401);
    });

    it('isolates transactions between users (BOLA protection)', async () => {
        const id = await createTransactionAs('user-a');

        const listRes = await transactionsRoutes.request('/', {
            headers: { 'x-test-user-id': 'user-b' },
        });
        expect(listRes.status).toBe(200);
        const listBody = (await listRes.json()) as { items: Array<{ id: string }> };
        expect(listBody.items.some((t) => t.id === id)).toBe(false);

        const patchRes = await transactionsRoutes.request(`/${id}`, {
            method: 'PATCH',
            headers: {
                'x-test-user-id': 'user-b',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ description: 'Unauthorized update' }),
        });
        expect(patchRes.status).toBe(404);

        const deleteRes = await transactionsRoutes.request(`/${id}`, {
            method: 'DELETE',
            headers: { 'x-test-user-id': 'user-b' },
        });
        expect(deleteRes.status).toBe(404);
    });

    it('allows owner to delete own transaction', async () => {
        const id = await createTransactionAs('user-a');

        const deleteRes = await transactionsRoutes.request(`/${id}`, {
            method: 'DELETE',
            headers: { 'x-test-user-id': 'user-a' },
        });
        expect(deleteRes.status).toBe(200);
    });
});