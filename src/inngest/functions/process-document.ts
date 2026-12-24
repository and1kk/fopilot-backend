import {
  createGroqVisionProvider,
  extractDocumentWithFallback,
  type AllowedScannerMimeType,
  type VisionProvider,
  type VisionScanInput,
} from '../../modules/scanner/index.js';
import { updateScanDocumentStatus } from '../../modules/scanner/service.js';
import { createTransaction } from '../../modules/transactions/service.js';
import { inngest } from '../client.js';

export interface DocumentUploadedEventData {
  jobId: string;
  userId: string;
  fileName: string;
  mimeType: AllowedScannerMimeType;
  fileBase64: string;
}

/**
 * Локальний fallback-провайдер для dev/demo, коли ключі Gemini/Groq ще не налаштовані.
 * Повертає валідну структуру `ExtractedDocument`, яка проходить через `extractDocumentWithFallback`.
 */
function createDevVisionProvider(name: 'gemini' | 'groq'): VisionProvider {
  return {
    name,
    async extract(input: VisionScanInput) {
      return {
        occurredAt: new Date().toISOString(),
        amountKopiyky: -125_000, // -1250.00 грн (приклад чеку/інвойсу)
        currency: 'UAH',
        category: 'Офіс та сервіси',
        description: `Скан: ${input.fileName}`,
        lineItems: [{ name: input.fileName, quantity: 1, amountKopiyky: -125_000 }],
      };
    },
  };
}

function resolveVisionProviders(): { primary: VisionProvider; fallback: VisionProvider } {
  const groqApiKey = process.env.GROQ_API_KEY;
  if (groqApiKey) {
    const groqProvider = createGroqVisionProvider(groqApiKey);
    // Поки GEMINI_API_KEY не підключений — використовуємо реальний Groq Vision як primary + fallback
    return {
      primary: groqProvider,
      fallback: groqProvider,
    };
  }

  return {
    primary: createDevVisionProvider('gemini'),
    fallback: createDevVisionProvider('groq'),
  };
}

export async function executeDocumentScanJob(data: DocumentUploadedEventData): Promise<void> {
  const { jobId, userId, fileName, mimeType, fileBase64 } = data;

  try {
    await updateScanDocumentStatus(userId, jobId, { status: 'processing', errorMessage: null });

    const buffer = new Uint8Array(Buffer.from(fileBase64, 'base64'));
    const { result, provider } = await extractDocumentWithFallback(
      { fileName, mimeType, buffer },
      resolveVisionProviders(),
    );

    const tx = await createTransaction(userId, {
      source: 'scanner',
      amountKopiyky: result.amountKopiyky,
      currency: result.currency,
      description: result.description || `Скан: ${fileName}`,
      occurredAt: result.occurredAt,
    });

    await updateScanDocumentStatus(userId, jobId, {
      status: 'completed',
      transactionId: tx.id,
      extractedJson: { ...result, provider },
      errorMessage: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown document scan error';
    await updateScanDocumentStatus(userId, jobId, {
      status: 'failed',
      errorMessage: message,
    });
  }
}

export const processScannedDocumentFn = inngest.createFunction(
  { id: 'process-scanned-document' },
  { event: 'scanner/document.uploaded' },
  async ({ event, step }) => {
    const data = event.data as DocumentUploadedEventData;
    await step.run('scan-and-persist-transaction', async () => {
      await executeDocumentScanJob(data);
    });
    return { jobId: data.jobId, status: 'done' };
  },
);
