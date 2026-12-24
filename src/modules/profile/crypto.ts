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
    const iv = randomBytes(12) //этой новый случайнфм номер конверта который раз будует подписывать его 
    const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
    const encrypted = cipher.update(plainText, 'utf8', 'base64') + cipher.final('base64'); //это строка берет шифрованный текст и конвертирует его в base64 что бы 
    //его можно было хранить в базе данных
    const authTag = cipher.getAuthTag().toString('base64'); //это строка берет тег аутентификации и конвертирует его в base64 что бы его можно было хранить в базе данных
    return `${iv.toString('base64')}:${encrypted}:${authTag}`}

export const decryptToken = (encryptedToken: string): string => { //это функция берет зашифрованный токен и расшифровывает его обратно в исходный текст
  const [ivBase64, encrypted, authTagBase64] = encryptedToken.split(':')//это строка берет зашифрованный токен и разделяет его на три части: iv, зашифрованный текст и тег аутентификации
  if (!ivBase64 || !encrypted || !authTagBase64) {//это строка проверяет, что все три части присутствуют, иначе выбрасывает ошибку
    throw new Error('Invalid encrypted token format');
  }
 
  const decipher = createDecipheriv(ALGORITHM, getEncryptionKey(), Buffer.from(ivBase64, 'base64'));//это строка создает новый объект расшифровки с использованием алгоритма, ключа и iv
  decipher.setAuthTag(Buffer.from(authTagBase64, 'base64')); //это строка устанавливает тег аутентификации для расшифровки
  const decrypted = decipher.update(encrypted, 'base64', 'utf8') + decipher.final('utf8');//это строка расшифровывает зашифрованный текст обратно в исходный текст
  return decrypted;

}
