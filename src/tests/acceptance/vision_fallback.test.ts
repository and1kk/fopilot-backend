import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { mockServer } from '../mocks/server.js'
import { MOCK_EXTRACTED_RECEIPT } from '../mocks/handlers.js'
import { createGroqVisionProvider } from '../../modules/scanner/providers.js';
import { extractDocumentWithFallback } from '../../modules/scanner/vision.adapter.js';


beforeAll(() => {
    mockServer.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
    mockServer.resetHandlers()
})

afterAll(() => {
    mockServer.close()
})

it('falls back from Gemini 429 to Groq via MSW', async () => {
    const primary = {
        name: 'gemini' as const,
        async extract() {
            throw Object.assign(new Error('Rate limit'), { status: 429 });
        }
    };

    const fallback = createGroqVisionProvider('test-key');

    const res = await extractDocumentWithFallback({
        fileName: 'receipt.jpg',
        mimeType: 'image/jpeg',
        buffer: new Uint8Array([1, 2, 3])
    }, { primary, fallback }
    );

    expect(res.provider).toBe('groq');
    expect(res.result.amountKopiyky).toBe(MOCK_EXTRACTED_RECEIPT.amountKopiyky);
})