import { processScannedDocumentFn } from './functions/process-document.js';

export { inngest } from './client.js';
export {
  executeDocumentScanJob,
  processScannedDocumentFn,
  type DocumentUploadedEventData,
} from './functions/process-document.js';

export const inngestFunctions = [processScannedDocumentFn];
