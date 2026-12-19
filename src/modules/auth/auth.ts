import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { db } from '../../db/index.js';
import { account, session, user, verification } from '../../db/schema/better-auth.schema.js';

const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
const authUrl = process.env.BETTER_AUTH_URL ?? 'http://localhost:3001';

export const auth = betterAuth({
  baseURL: authUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: 'pg', //pg это PostgreSQL, 
    schema: { //schema это схема базы данных, которая определяет структуру таблиц и их взаимосвязи
      user,
      session,
      account,
      verification,
    },
  }),
  emailAndPassword: { // это штука что бы пользователи могли регистрироваться и входить в систему с помощью электронной почты и пароля
    enabled: true,
  },
  // Разрешаем запросы с куками только с адреса нашего фронтенда
  trustedOrigins: [frontendUrl],
  advanced: {
    // В prod куки идут только по HTTPS; на localhost оставляем false, иначе браузер их не сохранит
    useSecureCookies: process.env.NODE_ENV === 'production',
    defaultCookieAttributes: {
      httpOnly: true, // JS на фронте не имеет доступа к куке (защита от XSS)
      sameSite: 'lax', // базовая защита от CSRF
    },
  },
});

// $Infer существует только на уровне TypeScript: забираем готовый тип { user, session }
export type AuthSession = typeof auth.$Infer.Session;
