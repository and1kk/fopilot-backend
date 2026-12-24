import { processScannedDocumentFn } from './functions/process-document.js';

export { inngest } from './client.js';
export {
  executeDocumentScanJob,
  processScannedDocumentFn,
  type DocumentUploadedEventData,
} from './functions/process-document.js';

// Список всех фоновых функций Inngest для регистрации в обработчике /api/inngest.
export const inngestFunctions = [processScannedDocumentFn];
