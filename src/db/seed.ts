import { assertKopiyky, type CurrencyCode, type TransactionSource } from '../shared/index.js';
import { getNbuRate } from '../modules/nbu/stub.js';
import { db } from './index.js';
import { transactions } from './schema/transactions.schema.js';

const SEED_USER_ID = 'seed-user-fop3';

interface SeedTransactionInput {
  externalId: string;
  source: TransactionSource;
  currency: CurrencyCode;
  amountKopiyky: number;
  description: string;
  daysAgo: number;
}

const SAMPLE_TRANSACTIONS: SeedTransactionInput[] = [
  { externalId: 'seed-tx-01', source: 'monobank', currency: 'UAH', amountKopiyky: 4500000, description: 'Оплата за розробку лендингу', daysAgo: 88 },
  { externalId: 'seed-tx-02', source: 'monobank', currency: 'USD', amountKopiyky: 120000, description: 'Upwork invoice #1041', daysAgo: 84 },
  { externalId: 'seed-tx-03', source: 'scanner', currency: 'UAH', amountKopiyky: -89000, description: 'Оплата хостингу', daysAgo: 81 },
  { externalId: 'seed-tx-04', source: 'monobank', currency: 'EUR', amountKopiyky: 85000, description: 'Design consulting (EU client)', daysAgo: 77 },
  { externalId: 'seed-tx-05', source: 'manual', currency: 'UAH', amountKopiyky: 1500000, description: 'Консультація з архітектури', daysAgo: 74 },
  { externalId: 'seed-tx-06', source: 'monobank', currency: 'USD', amountKopiyky: 65000, description: 'Monthly retainer — Acme LLC', daysAgo: 70 },
  { externalId: 'seed-tx-07', source: 'scanner', currency: 'UAH', amountKopiyky: -24500, description: 'Кава з клієнтом', daysAgo: 67 },
  { externalId: 'seed-tx-08', source: 'monobank', currency: 'UAH', amountKopiyky: 3200000, description: 'Підтримка сайту (квітень)', daysAgo: 63 },
  { externalId: 'seed-tx-09', source: 'scanner', currency: 'USD', amountKopiyky: -2000, description: 'OpenAI API subscription', daysAgo: 60 },
  { externalId: 'seed-tx-10', source: 'monobank', currency: 'EUR', amountKopiyky: 110000, description: 'Frontend audit', daysAgo: 56 },
  { externalId: 'seed-tx-11', source: 'monobank', currency: 'UAH', amountKopiyky: 2800000, description: 'Інтеграція платіжного шлюзу', daysAgo: 52 },
  { externalId: 'seed-tx-12', source: 'manual', currency: 'UAH', amountKopiyky: -176000, description: 'Сплата ЄСВ (місячний резерв)', daysAgo: 49 },
  { externalId: 'seed-tx-13', source: 'monobank', currency: 'USD', amountKopiyky: 150000, description: 'Upwork invoice #1042', daysAgo: 45 },
  { externalId: 'seed-tx-14', source: 'scanner', currency: 'UAH', amountKopiyky: -145000, description: 'Монітор / периферія (чек)', daysAgo: 42 },
  { externalId: 'seed-tx-15', source: 'monobank', currency: 'UAH', amountKopiyky: 1900000, description: 'Верстка email-шаблонів', daysAgo: 38 },
  { externalId: 'seed-tx-16', source: 'monobank', currency: 'EUR', amountKopiyky: 60000, description: 'UI kit license', daysAgo: 35 },
  { externalId: 'seed-tx-17', source: 'scanner', currency: 'USD', amountKopiyky: -1900, description: 'Cloudflare / domain renewal', daysAgo: 32 },
  { externalId: 'seed-tx-18', source: 'monobank', currency: 'USD', amountKopiyky: 90000, description: 'Monthly retainer — Acme LLC', daysAgo: 29 },
  { externalId: 'seed-tx-19', source: 'monobank', currency: 'UAH', amountKopiyky: 5400000, description: 'MVP розробка (етап 1)', daysAgo: 26 },
  { externalId: 'seed-tx-20', source: 'manual', currency: 'UAH', amountKopiyky: 750000, description: 'Ревʼю коду для партнера', daysAgo: 23 },
  { externalId: 'seed-tx-21', source: 'scanner', currency: 'UAH', amountKopiyky: -52000, description: 'Інтернет в офіс', daysAgo: 20 },
  { externalId: 'seed-tx-22', source: 'monobank', currency: 'EUR', amountKopiyky: 140000, description: 'API integration sprint', daysAgo: 17 },
  { externalId: 'seed-tx-23', source: 'monobank', currency: 'UAH', amountKopiyky: 3100000, description: 'Підтримка сайту (травень)', daysAgo: 14 },
  { externalId: 'seed-tx-24', source: 'scanner', currency: 'USD', amountKopiyky: -1500, description: 'Figma Pro subscription', daysAgo: 12 },
  { externalId: 'seed-tx-25', source: 'monobank', currency: 'USD', amountKopiyky: 180000, description: 'Upwork invoice #1043', daysAgo: 9 },
  { externalId: 'seed-tx-26', source: 'manual', currency: 'UAH', amountKopiyky: -95000, description: 'Коворкінг (денний абонемент)', daysAgo: 7 },
  { externalId: 'seed-tx-27', source: 'monobank', currency: 'UAH', amountKopiyky: 2250000, description: 'Оптимізація продуктивності', daysAgo: 5 },
  { externalId: 'seed-tx-28', source: 'monobank', currency: 'EUR', amountKopiyky: 50000, description: 'Bugfix package', daysAgo: 3 },
  { externalId: 'seed-tx-29', source: 'scanner', currency: 'UAH', amountKopiyky: -38000, description: 'Канцтовари (чек)', daysAgo: 2 },
  { externalId: 'seed-tx-30', source: 'monobank', currency: 'UAH', amountKopiyky: 4000000, description: 'MVP розробка (етап 2)', daysAgo: 1 },
];

function toUahEquivalentKopiyky(amountKopiyky: number, rateKopiykyPerUnit: number): number {
  assertKopiyky(amountKopiyky);
  assertKopiyky(rateKopiykyPerUnit);
  // amountKopiyky / 100 единиц валюты * rateKopiykyPerUnit
  return assertKopiyky(Math.round((amountKopiyky * rateKopiykyPerUnit) / 100));
}

async function seed() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Create backend/.env from backend/.env.example first.');
  }

  const now = Date.now();
  const rows = await Promise.all(
    SAMPLE_TRANSACTIONS.map(async (item) => {
      const occurredAt = new Date(now - item.daysAgo * 24 * 60 * 60 * 1000);
      const { rateKopiykyPerUnit } = await getNbuRate(item.currency, occurredAt);

      return {
        userId: SEED_USER_ID,
        externalId: item.externalId,
        source: item.source,
        amountKopiyky: assertKopiyky(item.amountKopiyky),
        currency: item.currency,
        uahEquivalentKopiyky: toUahEquivalentKopiyky(item.amountKopiyky, rateKopiykyPerUnit),
        description: item.description,
        occurredAt,
      };
    }),
  );

  const inserted = await db
    .insert(transactions)
    .values(rows)
    .onConflictDoNothing({ target: transactions.externalId })
    .returning({ id: transactions.id });

  console.log(`Seed complete: inserted ${inserted.length} of ${rows.length} sample transactions.`);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
