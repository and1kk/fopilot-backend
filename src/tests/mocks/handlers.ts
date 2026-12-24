import { HttpResponse, http, type RequestHandler } from 'msw';

export const MOCK_EXTRACTED_RECEIPT = {
  occurredAt: '2026-12-20T11:42:00.000Z',
  amountKopiyky: -48_550,
  currency: 'UAH',
  category: 'Офіс та кава',
  description: 'ТОВ КАВА ТА ОФІС — Чек №004821',
  lineItems: [
    { name: 'Папір офісний A4', quantity: 1, amountKopiyky: -24_500 },
    { name: 'Кава Американо', quantity: 2, amountKopiyky: -14_000 },
    { name: 'Блокнот А5', quantity: 1, amountKopiyky: -10_050 },
  ],
} as const;

/**
 * Переопределение для acceptance-тестов: имитирует 429 Too Many Requests от Gemini,
 * чтобы проверить exponential backoff и автоматический fallback на Groq.
 */
export const geminiRateLimitHandler = http.post(
  'https://generativelanguage.googleapis.com/v1beta/models/:modelAction',
  () =>
    HttpResponse.json(
      { error: { code: 429, message: 'Resource has been exhausted (e.g. check quota).' } },
      { status: 429 },
    ),
);

/**
 * MSW v2 handlers для всех внешних сервисов FOPilot:
 * - NBU Open API (официальные курсы валют)
 * - Monobank Open API (профиль клиента и выписка)
 * - Gemini & Groq Vision API (распознавание чеков/инвойсов)
 * - Telegram Bot API (уведомления)
 */
export const handlers: RequestHandler[] = [
  // 1. NBU Open API
  http.get('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange', ({ request }) => {
    const url = new URL(request.url);
    const valcode = url.searchParams.get('valcode')?.toUpperCase();
    const allRates = [
      { r030: 840, txt: 'Долар США', rate: 41.5, cc: 'USD', exchangedate: '20.12.2026' },
      { r030: 978, txt: 'Євро', rate: 44.8, cc: 'EUR', exchangedate: '20.12.2026' },
    ];
    const filtered = valcode ? allRates.filter((r) => r.cc === valcode) : allRates;
    return HttpResponse.json(filtered);
  }),

  // 2. Monobank Open API — client info & statement
  http.get('https://api.monobank.ua/personal/client-info', () =>
    HttpResponse.json({
      clientId: 'mono-client-1',
      name: 'ФОП Тестовий',
      accounts: [
        {
          id: 'mono-acc-usd',
          currencyCode: 840,
          balance: 250_000,
          type: 'fop',
          iban: 'UA213223130000026007233566001',
        },
      ],
    }),
  ),
  http.get('https://api.monobank.ua/personal/statement/:account/:from/:to', () =>
    HttpResponse.json([
      {
        id: 'mono-tx-1001',
        time: Math.floor(new Date('2026-12-20T10:00:00.000Z').getTime() / 1000),
        description: 'Upwork Payout',
        mcc: 7372,
        amount: 100_000, // +1000.00 USD in cents
        operationAmount: 100_000,
        currencyCode: 840,
      },
    ]),
  ),

  // 3. Groq Vision API (OpenAI-compatible)
  http.post('https://api.groq.com/openai/v1/chat/completions', () =>
    HttpResponse.json({
      id: 'chatcmpl-mock-groq',
      object: 'chat.completion',
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: JSON.stringify(MOCK_EXTRACTED_RECEIPT),
          },
          finish_reason: 'stop',
        },
      ],
    }),
  ),

  // 4. Google Gemini API
  http.post('https://generativelanguage.googleapis.com/v1beta/models/:modelAction', () =>
    HttpResponse.json({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(MOCK_EXTRACTED_RECEIPT) }],
          },
        },
      ],
    }),
  ),

  // 5. Telegram Bot API
  http.post('https://api.telegram.org/bot:token/sendMessage', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return HttpResponse.json({
      ok: true,
      result: {
        message_id: 1,
        chat: { id: body['chat_id'] ?? 123456 },
        text: body['text'] ?? '',
      },
    });
  }),
];
