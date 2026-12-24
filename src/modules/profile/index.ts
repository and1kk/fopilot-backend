import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthVariables } from '../auth/middleware.js';
import {eq} from 'drizzle-orm';
import {randomUUID} from 'node:crypto';
import {db} from '../../db/index.js';
import { fopProfiles } from '../../db/schema/index.js';
import {encryptToken} from './crypto.js';
export const updateProfileSchema = z.object({
  fopGroup: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  fullName: z.string().trim().max(200).nullable().optional(),
  ipn: z //ipn  это идентификационный номер налогоплательщика (ИНН) в Украине, который состоит из 10 цифр
    .string()
    .trim()
    .regex(/^\d{10}$/, 'IPN must be 10 digits')
    .nullable()
    .optional(),
  iban: z.string().trim().max(34).nullable().optional(), //iban это международный номер банковского счета (IBAN), который может содержать до 34 символов, включая буквы и цифры
  /** Plain X-Token from user input; must be encrypted before saving and never returned back. */
  monobankToken: z.string().trim().min(10).max(256).nullable().optional(),
  telegramChatId: z.string().trim().max(64).nullable().optional(),
});

export const profileRoutes = new Hono<{ Variables: AuthVariables }>()
  .use('*', authMiddleware) //* Говорит о том, что все маршруты в этом роутере будут использовать middleware для аутентификации
  .get('/', async (c) => {
    const user = c.get('user');
    // TODO (Red Zone): Query `fopProfiles` strictly filtered by `eq(fopProfiles.userId, user.id)`.
    // Return DTO with `hasMonobankToken: Boolean(row?.monobankTokenEncrypted)` (never return the token itself).
    try {
      
      const profiles = await db.select().from(fopProfiles).where(eq(fopProfiles.userId, user.id)).limit(1);//eq это функция из Drizzle ORM, которая создает условие равенства для фильтрации записей в базе данных. В данном случае она используется для фильтрации записей в таблице fopProfiles по userId, чтобы найти профиль, соответствующий текущему пользователю.
      const [profile] = profiles;//тут мы говорим что мы берем первый элемент из массива profile и присваиваем его переменной profile, так как мы ожидаем, что будет найден только один профиль для данного пользователя
      if (!profile) {
        return c.json(
          {
            userId: user.id,
            fopGroup: 3 as 1 | 2 | 3,
            fullName: null as string | null,
            ipn: null as string | null,
            iban: null as string | null,
            hasMonobankToken: false,
            telegramChatId: null as string | null,
          },
          200,
        );
      }

      return c.json(
        {
          userId: user.id,
          fopGroup: profile.fopGroup as 1 | 2 | 3,
          fullName: profile.fullName as string | null,
          ipn: profile.ipn as string | null,
          iban: profile.iban as string | null,
          hasMonobankToken: Boolean(profile.monobankTokenEncrypted),
          telegramChatId: profile.telegramChatId as string | null,
        },
        200,
      );
    } catch (error) {
      console.error('Error fetching profile:', error);
      return c.json({ error: 'Failed to fetch profile' }, 500);
    }
  })
  .patch('/', async (c) => {
    const user = c.get('user');
    const body = await c.req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid profile payload', details: parsed.error.flatten() }, 400);
    }
    try {
      const data = parsed.data;
      const updateData: Partial<typeof fopProfiles.$inferInsert> = {};//inferInsert это тип, который представляет собой объект, содержащий все поля, необходимые для вставки новой записи в таблицу fopProfiles. Он автоматически выводится из схемы таблицы fopProfiles и включает все обязательные и необязательные поля, определенные в этой схеме. В данном случае мы используем Partial<typeof fopProfiles.$inferInsert>, чтобы создать объект updateData, который может содержать только часть полей, необходимых для обновления существующей записи в таблице fopProfiles.


      if (data.fopGroup !== undefined) updateData.fopGroup = data.fopGroup;
      if (data.fullName !== undefined) updateData.fullName = data.fullName;
      if (data.ipn !== undefined) updateData.ipn = data.ipn;
      if (data.iban !== undefined) updateData.iban = data.iban;
      if (data.telegramChatId !== undefined) updateData.telegramChatId = data.telegramChatId;

      if (data.monobankToken !== undefined) {
        updateData.monobankTokenEncrypted =
          data.monobankToken === null ? null : encryptToken(data.monobankToken);
      }

      // [Обновлено — Блок 3] Upsert профиля в Postgres:
      // insert + onConflictDoUpdate нужен потому, что при первом сохранении строки в fop_profiles ещё нет,
      // а при повторных — строка с таким userId уже существует (на user_id стоит UNIQUE).
      const [saved] = await db
        .insert(fopProfiles)
        // Если строки ещё нет — создаём новую. userId берём строго из сессии (user.id), а не из body (защита от BOLA).
        .values({
          id: randomUUID(),
          userId: user.id,
          ...updateData,
        })
        // Если строка для этого userId уже есть — обновляем только присланные поля (updateData).
        // updatedAt: new Date() также страхует от пустого SET в Postgres, если пришёл пустой JSON `{}`.
        .onConflictDoUpdate({
          target: fopProfiles.userId,
          set: {
            ...updateData,
            updatedAt: new Date(),
          },
        })
        // returning() сразу возвращает актуальную строку из БД, чтобы не делать отдельный SELECT.
        .returning();

      // Защитная проверка для TypeScript (и на случай сбоя БД), что строка действительно вернулась.
      if (!saved) {
        return c.json({ error: 'Failed to save profile' }, 500);
      }

      // Сам токен (ни сырой, ни зашифрованный) наружу никогда не отдаём — только булевый флаг hasMonobankToken.
      return c.json(
        {
          userId: user.id,
          fopGroup: saved.fopGroup as 1 | 2 | 3,
          fullName: saved.fullName as string | null,
          ipn: saved.ipn as string | null,
          iban: saved.iban as string | null,
          hasMonobankToken: Boolean(saved.monobankTokenEncrypted),
          telegramChatId: saved.telegramChatId as string | null,
        },
        200,
      );
    } catch (error) {
      console.error('Error updating profile:', error);
      return c.json({ error: 'Failed to update profile' }, 500);
    }
  });
