import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  documents,
  type DocumentRecord,
  type DocumentScanStatus,
} from '../../db/schema/documents.schema.js';

export interface DocumentDto {
  id: string;
  userId: string;
  transactionId: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentScanStatus;
  extractedJson: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

function toDocumentDto(row: DocumentRecord): DocumentDto {
  return {
    id: row.id,
    userId: row.userId,
    transactionId: row.transactionId,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    status: row.status,
    extractedJson: row.extractedJson,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createScanDocumentJob(
  userId: string,
  file: { name: string; mimeType: string; sizeBytes: number },
): Promise<DocumentDto> {
  const [created] = await db
    .insert(documents)
    .values({
      userId,
      fileName: file.name,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      status: 'pending',
    })
    .returning();

  if (!created) {
    throw new Error('Failed to create scan job');
  }

  return toDocumentDto(created);
}

export async function getScanDocumentJob(
  userId: string,
  jobId: string,
): Promise<DocumentDto | null> {
  const [row] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, jobId), eq(documents.userId, userId)));

  return row ? toDocumentDto(row) : null;
}

export async function updateScanDocumentStatus(
  userId: string,
  jobId: string,
  patch: {
    status: DocumentScanStatus;
    transactionId?: string | null;
    extractedJson?: Record<string, unknown> | null;
    errorMessage?: string | null;
  },
): Promise<DocumentDto | null> {
  const [updated] = await db
    .update(documents)
    .set({
      status: patch.status,
      ...(patch.transactionId !== undefined ? { transactionId: patch.transactionId } : {}),
      ...(patch.extractedJson !== undefined ? { extractedJson: patch.extractedJson } : {}),
      ...(patch.errorMessage !== undefined ? { errorMessage: patch.errorMessage } : {}),
    })
    .where(and(eq(documents.id, jobId), eq(documents.userId, userId)))
    .returning();

  return updated ? toDocumentDto(updated) : null;
}

export async function listUserDocuments(userId: string): Promise<DocumentDto[]> {
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.userId, userId))
    .orderBy(desc(documents.createdAt));

  return rows.map(toDocumentDto);
}
