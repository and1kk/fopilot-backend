
import type { AllowedScannerMimeType, ExtractedDocument } from './schemas.js';
import { extractedDocumentSchema } from './schemas.js';

export interface VisionScanInput {
  fileName: string;
  mimeType: AllowedScannerMimeType;
  buffer: Uint8Array;
}

export interface VisionProvider {
  readonly name: 'gemini' | 'groq';
  extract(input: VisionScanInput): Promise<ExtractedDocument>;
}

/**
 * [RED ZONE — Human-First]
 * Задача 2.2: Реализовать Vision LLM Adapter:
 * 1. Отправка документа в primary provider (`gemini`) с валидацией ответа через `extractedDocumentSchema`.
 * 2. Exponential backoff при временных ошибках (429 / 503).
 * 3. Автоматический fallback на `groq`, если `gemini` недоступен или исчерпал ретраи.
 */

const isRetryableError = (err: unknown) => {
  const status = (err as { status?: number })?.status
  return status === 429 || status === 503
}

const withRetry = async<T> (fn: () => Promise<T>, maxAttempts: number = 3, baseDelayMs: number = 200) => {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const result = await fn()
      return result
    } catch(error) {
      if (isRetryableError(error) && attempt < maxAttempts - 1) {
        const delay = baseDelayMs * 2 ** attempt
        await new Promise(resolve => setTimeout(resolve, delay))
      } else {
        throw error
      }
    }
  }
}

export async function extractDocumentWithFallback(
  _input: VisionScanInput,
  _providers?: { primary: VisionProvider; fallback: VisionProvider },
): Promise<{ result: ExtractedDocument; provider: 'gemini' | 'groq' }> {
  if (!_providers) throw new Error('Vision providers are not configured');

  try {
    const raw = await withRetry(() => _providers.primary.extract(_input));
    const result = extractedDocumentSchema.parse(raw);

    return { result, provider: _providers.primary.name };
  } catch (err) {
    if (!isRetryableError(err)) {
      throw err;
    } else {
      const raw = await withRetry(() => _providers.fallback.extract(_input))
      const result = extractedDocumentSchema.parse(raw)

      return { result, provider: _providers.fallback.name }    
    }   
  }
}
