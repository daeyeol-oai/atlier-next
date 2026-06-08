import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "@/lib/db/client";
import type { AgentTimelineEvent } from "@/lib/db/types";

export interface AgentConversation {
  id: string;
  userId: string | null;
  channel: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppendAgentEventInput {
  conversationId: string;
  eventType: string;
  actor: AgentTimelineEvent["actor"];
  payload: unknown;
  toolName?: string | null;
  toolCallId?: string | null;
}

export interface GeneratedDocument {
  id: string;
  userId: string | null;
  conversationId: string | null;
  orderId: string | null;
  kind: "INVOICE" | "COMPARISON_REPORT" | "OTHER";
  title: string;
  filePath: string;
  fileName: string | null;
  mimeType: string;
  bytes: Uint8Array | null;
  byteLength: number | null;
  metadata: unknown;
  createdAt: string;
}

export function createConversation(
  input: { userId?: string | null; channel?: string; title?: string | null },
  db: DatabaseSync = getDb(),
): AgentConversation {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO agent_conversations (id, user_id, channel, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, input.userId ?? null, input.channel ?? "REALTIME", input.title ?? null, now, now);
  return getConversation(id, db) as AgentConversation;
}

export function getConversation(
  id: string,
  db: DatabaseSync = getDb(),
): AgentConversation | null {
  const row = db.prepare("SELECT * FROM agent_conversations WHERE id = ?").get(id);
  return row ? mapConversation(row) : null;
}

export function listUserConversations(
  userId: string,
  limit = 50,
  db: DatabaseSync = getDb(),
): AgentConversation[] {
  return db
    .prepare(
      "SELECT * FROM agent_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
    )
    .all(userId, Math.min(Math.max(limit, 1), 200))
    .map(mapConversation);
}

export function appendAgentEvent(
  input: AppendAgentEventInput,
  db: DatabaseSync = getDb(),
): AgentTimelineEvent {
  return withTransaction((transaction) => {
    const id = randomUUID();
    const now = new Date().toISOString();
    const row = transaction
      .prepare(
        "SELECT COALESCE(MAX(sequence), -1) + 1 AS next_sequence FROM agent_events WHERE conversation_id = ?",
      )
      .get(input.conversationId) as { next_sequence: number };
    transaction.prepare(
      `INSERT INTO agent_events
        (id, conversation_id, sequence, event_type, actor, payload_json, tool_name, tool_call_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      input.conversationId,
      row.next_sequence,
      input.eventType,
      input.actor,
      JSON.stringify(input.payload),
      input.toolName ?? null,
      input.toolCallId ?? null,
      now,
    );
    transaction.prepare("UPDATE agent_conversations SET updated_at = ? WHERE id = ?").run(
      now,
      input.conversationId,
    );
    return getAgentEvent(id, transaction) as AgentTimelineEvent;
  }, db);
}

export function getConversationTimeline(
  conversationId: string,
  options: { limit?: number; before?: string } = {},
  db: DatabaseSync = getDb(),
): AgentTimelineEvent[] {
  const limit = Math.min(Math.max(options.limit ?? 500, 1), 2_000);
  return db
    .prepare(
      `SELECT * FROM (
         SELECT * FROM agent_events
         WHERE conversation_id = ? AND (? IS NULL OR created_at < ?)
         ORDER BY sequence DESC LIMIT ?
       ) recent_events
       ORDER BY sequence ASC`,
    )
    .all(conversationId, options.before ?? null, options.before ?? null, limit)
    .map(mapAgentEvent);
}

export function upsertMemory(
  input: { userId: string; scope?: string; key: string; value: unknown },
  db: DatabaseSync = getDb(),
): { id: string; userId: string; scope: string; key: string; value: unknown; updatedAt: string } {
  const id = randomUUID();
  const now = new Date().toISOString();
  const scope = input.scope ?? "SHOPPING";
  db.prepare(
    `INSERT INTO agent_memories
      (id, user_id, scope, memory_key, value_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, scope, memory_key) DO UPDATE SET
       value_json = excluded.value_json, updated_at = excluded.updated_at`,
  ).run(id, input.userId, scope, input.key, JSON.stringify(input.value), now, now);
  const row = db
    .prepare("SELECT * FROM agent_memories WHERE user_id = ? AND scope = ? AND memory_key = ?")
    .get(input.userId, scope, input.key) as Record<string, unknown>;
  return mapMemory(row);
}

export function listMemories(
  userId: string,
  scope?: string,
  db: DatabaseSync = getDb(),
) {
  return db
    .prepare(
      `SELECT * FROM agent_memories
       WHERE user_id = ? AND (? IS NULL OR scope = ?)
       ORDER BY updated_at DESC`,
    )
    .all(userId, scope ?? null, scope ?? null)
    .map(mapMemory);
}

export function createGeneratedDocument(
  input: {
    userId?: string | null;
    conversationId?: string | null;
    orderId?: string | null;
    kind: GeneratedDocument["kind"];
    title: string;
    filePath: string;
    fileName?: string | null;
    mimeType: string;
    bytes?: Uint8Array | null;
    metadata?: unknown;
  },
  db: DatabaseSync = getDb(),
): GeneratedDocument {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO generated_documents
      (id, user_id, conversation_id, order_id, kind, title, file_path, file_name,
       mime_type, content_blob, byte_length, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.userId ?? null,
    input.conversationId ?? null,
    input.orderId ?? null,
    input.kind,
    input.title,
    input.filePath,
    input.fileName ?? null,
    input.mimeType,
    input.bytes ?? null,
    input.bytes?.byteLength ?? null,
    JSON.stringify(input.metadata ?? {}),
    new Date().toISOString(),
  );
  return getGeneratedDocument(id, db) as GeneratedDocument;
}

export function getGeneratedDocument(
  id: string,
  db: DatabaseSync = getDb(),
): GeneratedDocument | null {
  const row = db.prepare("SELECT * FROM generated_documents WHERE id = ?").get(id);
  return row ? mapDocument(row) : null;
}

export function findGeneratedDocumentByArtifactHash(
  input: {
    artifactHash: string;
    userId?: string | null;
    conversationId?: string | null;
  },
  db: DatabaseSync = getDb(),
): GeneratedDocument | null {
  const userId = input.userId ?? null;
  const conversationId = input.conversationId ?? null;
  const row = userId
    ? db.prepare(
      `SELECT * FROM generated_documents
       WHERE json_extract(metadata_json, '$.artifactHash') = ? AND user_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
    ).get(input.artifactHash, userId)
    : db.prepare(
      `SELECT * FROM generated_documents
       WHERE json_extract(metadata_json, '$.artifactHash') = ?
         AND user_id IS NULL AND conversation_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
    ).get(input.artifactHash, conversationId);
  return row ? mapDocument(row) : null;
}

export function getGeneratedDocumentStorageUsage(
  input: { userId?: string | null; conversationId?: string | null } = {},
  db: DatabaseSync = getDb(),
) {
  const userId = input.userId ?? null;
  const conversationId = input.conversationId ?? null;
  const row = userId
    ? db.prepare(
      "SELECT COALESCE(SUM(byte_length), 0) AS bytes FROM generated_documents WHERE user_id = ?",
    ).get(userId)
    : conversationId
      ? db.prepare(
        `SELECT COALESCE(SUM(byte_length), 0) AS bytes
         FROM generated_documents
         WHERE user_id IS NULL AND conversation_id = ?`,
      ).get(conversationId)
      : db.prepare(
        "SELECT COALESCE(SUM(byte_length), 0) AS bytes FROM generated_documents",
      ).get();
  return Number((row as { bytes?: number | bigint } | undefined)?.bytes ?? 0);
}

export function getGeneratedDocumentCount(
  input: { userId?: string | null; conversationId?: string | null } = {},
  db: DatabaseSync = getDb(),
) {
  const userId = input.userId ?? null;
  const conversationId = input.conversationId ?? null;
  const row = userId
    ? db.prepare(
      "SELECT COUNT(*) AS count FROM generated_documents WHERE user_id = ?",
    ).get(userId)
    : conversationId
      ? db.prepare(
        `SELECT COUNT(*) AS count FROM generated_documents
         WHERE user_id IS NULL AND conversation_id = ?`,
      ).get(conversationId)
      : db.prepare("SELECT COUNT(*) AS count FROM generated_documents").get();
  return Number((row as { count?: number | bigint } | undefined)?.count ?? 0);
}

export function pruneExpiredGuestDocuments(
  cutoff: string,
  db: DatabaseSync = getDb(),
) {
  return Number(
    db.prepare(
      "DELETE FROM generated_documents WHERE user_id IS NULL AND created_at < ?",
    ).run(cutoff).changes,
  );
}

function getAgentEvent(id: string, db: DatabaseSync): AgentTimelineEvent | null {
  const row = db.prepare("SELECT * FROM agent_events WHERE id = ?").get(id);
  return row ? mapAgentEvent(row) : null;
}

function mapConversation(row: Record<string, unknown>): AgentConversation {
  return {
    id: row.id as string,
    userId: (row.user_id as string | null) ?? null,
    channel: row.channel as string,
    title: (row.title as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapAgentEvent(row: Record<string, unknown>): AgentTimelineEvent {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    sequence: row.sequence as number,
    eventType: row.event_type as string,
    actor: row.actor as AgentTimelineEvent["actor"],
    payload: parseJson(row.payload_json as string, null),
    toolName: (row.tool_name as string | null) ?? null,
    toolCallId: (row.tool_call_id as string | null) ?? null,
    createdAt: row.created_at as string,
  };
}

function mapMemory(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    scope: row.scope as string,
    key: row.memory_key as string,
    value: parseJson(row.value_json as string, null),
    updatedAt: row.updated_at as string,
  };
}

function mapDocument(row: Record<string, unknown>): GeneratedDocument {
  return {
    id: row.id as string,
    userId: (row.user_id as string | null) ?? null,
    conversationId: (row.conversation_id as string | null) ?? null,
    orderId: (row.order_id as string | null) ?? null,
    kind: row.kind as GeneratedDocument["kind"],
    title: row.title as string,
    filePath: row.file_path as string,
    fileName: (row.file_name as string | null) ?? null,
    mimeType: row.mime_type as string,
    bytes: row.content_blob ? new Uint8Array(row.content_blob as Uint8Array) : null,
    byteLength: (row.byte_length as number | null) ?? null,
    metadata: parseJson(row.metadata_json as string, {}),
    createdAt: row.created_at as string,
  };
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
