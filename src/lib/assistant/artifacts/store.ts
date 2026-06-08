import "server-only";

import { readFile } from "node:fs/promises";
import { basename, join, resolve, sep } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import {
  createGeneratedDocument,
  findGeneratedDocumentByArtifactHash,
  getGeneratedDocumentCount,
  getGeneratedDocumentStorageUsage,
  getGeneratedDocument,
  pruneExpiredGuestDocuments,
  type GeneratedDocument,
} from "@/lib/db/agent";
import { getDb, withTransaction } from "@/lib/db/client";
import type { SessionUser } from "@/lib/db/types";
import { safeArtifactFileName } from "./id";
import type { GeneratedArtifact, StoredArtifact } from "./types";

export const MAX_ARTIFACT_BYTES = 2 * 1024 * 1024;
export const MAX_GUEST_ARTIFACT_BYTES = 5 * 1024 * 1024;
export const MAX_USER_ARTIFACT_BYTES = 32 * 1024 * 1024;
export const MAX_GLOBAL_ARTIFACT_BYTES = 256 * 1024 * 1024;
export const MAX_GUEST_ARTIFACT_COUNT = 40;
export const MAX_USER_ARTIFACT_COUNT = 200;
export const MAX_GLOBAL_ARTIFACT_COUNT = 2_000;
const GUEST_RETENTION_MS = 7 * 24 * 60 * 60 * 1_000;

class ArtifactStorageError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ArtifactStorageError";
    this.status = status;
  }
}

function storageRoot() {
  return resolve(
    process.env.ATLIER_GENERATED_DIR?.trim() ||
      join(process.cwd(), ".data", "generated"),
  );
}

function documentKind(kind: GeneratedArtifact["kind"]): GeneratedDocument["kind"] {
  return kind === "invoice" ? "INVOICE" : "COMPARISON_REPORT";
}

export async function persistGeneratedArtifact(input: {
  artifact: GeneratedArtifact;
  userId?: string | null;
  orderId?: string | null;
}, db: DatabaseSync = getDb()): Promise<StoredArtifact> {
  if (input.artifact.bytes.byteLength > MAX_ARTIFACT_BYTES) {
    throw new ArtifactStorageError(
      "The generated document is too large to store. Reduce its content and try again.",
      413,
    );
  }

  return withTransaction((transaction) => {
    const fileName =
      safeArtifactFileName(input.artifact.fileName) || `${input.artifact.id}.bin`;
    const userId = input.userId ?? null;
    const conversationId = input.artifact.conversationId;
    pruneExpiredGuestDocuments(
      new Date(Date.now() - GUEST_RETENTION_MS).toISOString(),
      transaction,
    );
    const existing = findGeneratedDocumentByArtifactHash(
      { artifactHash: input.artifact.id, userId, conversationId },
      transaction,
    );
    if (existing) return storedArtifact(existing, input.artifact, fileName);

    const ownerScope = userId ? { userId } : { conversationId };
    const ownerUsage = getGeneratedDocumentStorageUsage(ownerScope, transaction);
    const ownerCount = getGeneratedDocumentCount(ownerScope, transaction);
    const ownerByteLimit = userId
      ? MAX_USER_ARTIFACT_BYTES
      : MAX_GUEST_ARTIFACT_BYTES;
    const ownerCountLimit = userId
      ? MAX_USER_ARTIFACT_COUNT
      : MAX_GUEST_ARTIFACT_COUNT;
    if (
      ownerUsage + input.artifact.bytes.byteLength > ownerByteLimit ||
      ownerCount >= ownerCountLimit
    ) {
      throw new ArtifactStorageError(
        "The generated-document storage quota has been reached.",
        429,
      );
    }
    const globalUsage = getGeneratedDocumentStorageUsage({}, transaction);
    const globalCount = getGeneratedDocumentCount({}, transaction);
    if (
      globalUsage + input.artifact.bytes.byteLength > MAX_GLOBAL_ARTIFACT_BYTES ||
      globalCount >= MAX_GLOBAL_ARTIFACT_COUNT
    ) {
      throw new ArtifactStorageError(
        "Generated-document storage is temporarily full.",
        429,
      );
    }

    const document = createGeneratedDocument({
      userId,
      conversationId,
      orderId: input.orderId ?? null,
      kind: documentKind(input.artifact.kind),
      title: input.artifact.title,
      filePath: `sqlite://generated_documents/${input.artifact.id}`,
      fileName,
      mimeType: input.artifact.mimeType,
      bytes: input.artifact.bytes,
      metadata: {
        ...input.artifact.metadata,
        artifactHash: input.artifact.id,
        fileName,
        byteLength: input.artifact.bytes.byteLength,
      },
    }, transaction);

    return storedArtifact(document, input.artifact, fileName);
  }, db);
}

function storedArtifact(
  document: GeneratedDocument,
  artifact: GeneratedArtifact,
  fileName: string,
): StoredArtifact {
  return {
    id: document.id,
    conversationId: artifact.conversationId,
    kind: artifact.kind,
    fileName: document.fileName ?? fileName,
    mimeType: document.mimeType,
    title: document.title,
    createdAt: document.createdAt,
    byteLength: document.byteLength ?? artifact.bytes.byteLength,
    downloadUrl: `/api/artifacts/${document.id}`,
    metadata: artifact.metadata,
  };
}

export function getArtifactDocument(id: string) {
  return getGeneratedDocument(id);
}

export async function readArtifactBytes(document: GeneratedDocument) {
  if (document.bytes) return document.bytes;
  const root = storageRoot();
  const filePath = resolve(document.filePath);
  if (!filePath.startsWith(`${root}${sep}`)) {
    throw new Error("Artifact path is outside the configured storage root.");
  }
  return readFile(filePath);
}

export function artifactDownloadName(document: GeneratedDocument) {
  if (document.fileName) return safeArtifactFileName(document.fileName);
  if (
    document.metadata &&
    typeof document.metadata === "object" &&
    "fileName" in document.metadata &&
    typeof (document.metadata as { fileName?: unknown }).fileName === "string"
  ) {
    return safeArtifactFileName(
      (document.metadata as { fileName: string }).fileName,
    );
  }
  return safeArtifactFileName(basename(document.filePath)) || "atlier-artifact";
}

export function canDownloadArtifact(input: {
  document: GeneratedDocument;
  user: SessionUser | null;
  cookieConversationId: string | null;
}) {
  if (input.user?.role === "ADMIN") return true;
  if (input.document.userId) return input.document.userId === input.user?.id;
  return Boolean(
    input.document.conversationId &&
      input.document.conversationId === input.cookieConversationId,
  );
}
