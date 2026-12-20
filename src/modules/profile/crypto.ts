import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error('TOKEN_ENCRYPTION_KEY environment variable is not set');
  }
  const key = Buffer.from(raw, 'hex');
  if (key.length !== 32) {
    throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes (64 hex characters)');
  }
  return key;
}

export const encryptToken = (plainText: string): string => {
  const iv = randomBytes(12); //этой новый случайнфм номер конверта который раз будует подписывать его
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = cipher.update(plainText, 'utf8', 'base64') + cipher.final('base64');
  const authTag = cipher.getAuthTag().toString('base64');

  return `${iv.toString('base64')}:${authTag}:${encrypted}`;
};

export const decryptToken = (payload: string): string => {
  const [ivB64, authTagB64, encrypted] = payload.split(':');
  if (!ivB64 || !authTagB64 || !encrypted) {
    throw new Error('Invalid encrypted token format');
  }
  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(authTagB64, 'base64'));

  return decipher.update(encrypted, 'base64', 'utf8') + decipher.final('utf8');
};
