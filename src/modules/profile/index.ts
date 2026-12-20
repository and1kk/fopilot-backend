import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthVariables } from '../auth/middleware.js';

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
    return c.json({
      userId: user.id,
      fopGroup: 3 as 1 | 2 | 3,
      fullName: null as string | null,
      ipn: null as string | null,
      iban: null as string | null,
      hasMonobankToken: false,
      telegramChatId: null as string | null,
    });
  })
  .patch('/', async (c) => {
    const user = c.get('user');
    const body = await c.req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid profile payload', details: parsed.error.flatten() }, 400);
    }

    // TODO (Red Zone):
    // 1. If `parsed.data.monobankToken` is provided (non-null), encrypt it with AES-256-GCM before saving.
    //    If it is `null`, explicitly clear `monobankTokenEncrypted`.
    // 2. Upsert/update `fopProfiles` strictly scoped to `eq(fopProfiles.userId, user.id)`.
    // 3. Return the updated public DTO (with `hasMonobankToken`, never the raw/encrypted token).
    return c.json({
      ok: true,
      userId: user.id,
      updatedFields: Object.keys(parsed.data),
    });
  });
