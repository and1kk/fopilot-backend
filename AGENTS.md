# Backend AGENTS.md

Стек: **Node.js + Hono + Drizzle ORM + Better Auth + Neon PostgreSQL + Inngest**.

## Архитектурные правила

1. **Схемы БД (`src/db/schema/`):**
   - Каждый домен держит свои таблицы в отдельном файле `<module>.schema.ts`.
   - `transactions.schema.ts` — общая таблица транзакций, используемая несколькими модулями.
   - Все схемы реэкспортируются через `src/db/schema/index.ts`.
2. **Модули (`src/modules/`):**
   - Доступные модули: `auth`, `monobank`, `nbu`, `dashboard`, `telegram`, `scanner`, `transactions`, `archive`.
   - Роуты пишутся на Hono с цепочкой методов (`.get(...)`, `.post(...)`), чтобы сохранять типы для Hono RPC (`AppType`).
   - Валидация входных данных выполняется через Zod-схемы из `@fopilot/shared`.
3. **Фоновые задачи (`src/inngest/`):**
   - Длительные операции (синхронизация Monobank, обновление курсов НБУ, OCR-сканирование, уведомления Telegram) выносятся в функции Inngest.
4. **Тесты (`src/tests/`):**
   - Внешние API (Monobank, НБУ, Telegram) мокаются через MSW в `src/tests/mocks/`.
   - **ВАЖНО:** Директория `src/tests/acceptance/` — **read-only для ИИ-агентов**. Не изменяйте и не удаляйте acceptance-тесты без прямого указания человека.
