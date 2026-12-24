import { extractedDocumentSchema } from './schemas.js';
import type { VisionProvider, VisionScanInput } from './vision.adapter.js';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

const EXTRACTION_SYSTEM_PROMPT = `You are a Ukrainian FOP bookkeeping assistant.
Extract receipt or invoice data from the provided image and respond ONLY with a valid JSON object matching this exact structure:
{
  "occurredAt": "ISO-8601 UTC datetime string (e.g. 2026-12-20T12:00:00.000Z)",
  "amountKopiyky": integer (negative for expenses/receipts, positive for client invoices; 1 UAH = 100 kopiyky, NEVER float),
  "currency": "UAH" | "USD" | "EUR",
  "category": "short Ukrainian category name (e.g. Офіс, Хостинг, Продукти, Послуги)",
  "description": "short merchant + purpose summary in Ukrainian or original language",
  "lineItems": [
    { "name": "item name", "quantity": 1, "amountKopiyky": integer }
  ]
}
If the date is missing on the receipt, use the current UTC timestamp. All monetary values MUST be non-zero integers in kopiyky/cents.`;

class ProviderHttpError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ProviderHttpError';
    this.status = status;
  }
}

export function createGroqVisionProvider(
  apiKey: string,
  model = process.env.GROQ_VISION_MODEL || DEFAULT_GROQ_VISION_MODEL,
): VisionProvider {
  return {
    name: 'groq',
    async extract(input: VisionScanInput) {
      if (input.mimeType === 'application/pdf') {
        throw new ProviderHttpError(
          'Groq Vision supports image receipts (JPEG, PNG, WebP). Please upload a photo/screenshot of the invoice.',
          400,
        );
      }

      const base64 = Buffer.from(input.buffer).toString('base64');
      const dataUrl = `data:${input.mimeType};base64,${base64}`;

      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: EXTRACTION_SYSTEM_PROMPT },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Extract receipt/invoice data from "${input.fileName}". Return only JSON.`,
                },
                {
                  type: 'image_url',
                  image_url: { url: dataUrl },
                },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new ProviderHttpError(
          `Groq API error (${response.status}): ${errorText.slice(0, 300)}`,
          response.status,
        );
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('Groq returned an empty response');
      }

      const parsedJson = JSON.parse(content) as unknown;
      return extractedDocumentSchema.parse(parsedJson);
    },
  };
}
