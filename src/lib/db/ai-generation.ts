import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb } from "@/lib/db/client";

export type AiGenerationStatus =
  | "QUEUED"
  | "RUNNING"
  | "READY_FOR_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "FAILED";

export interface AiGenerationJob {
  id: string;
  entityType: string;
  entityId: string | null;
  status: AiGenerationStatus;
  model: string;
  prompt: string;
  output: unknown;
  reviewNotes: string | null;
  error: string | null;
  createdBy: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export function createAiGenerationJob(
  input: {
    entityType: string;
    entityId?: string | null;
    status?: AiGenerationStatus;
    model: string;
    prompt: string;
    output?: unknown;
    error?: string | null;
    createdBy?: string | null;
  },
  db: DatabaseSync = getDb(),
): AiGenerationJob {
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO ai_generation_jobs
      (id, entity_type, entity_id, status, model, prompt, output_json, error,
       created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.entityType,
    input.entityId ?? null,
    input.status ?? "READY_FOR_REVIEW",
    input.model,
    input.prompt,
    input.output === undefined ? null : JSON.stringify(input.output),
    input.error ?? null,
    input.createdBy ?? null,
    now,
    now,
  );
  return getAiGenerationJob(id, db) as AiGenerationJob;
}

export function getAiGenerationJob(
  id: string,
  db: DatabaseSync = getDb(),
): AiGenerationJob | null {
  const row = db.prepare("SELECT * FROM ai_generation_jobs WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapJob(row) : null;
}

export function linkAiGenerationJobs(
  ids: string[],
  entityId: string,
  createdBy?: string | null,
  db: DatabaseSync = getDb(),
): number {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (!uniqueIds.length) return 0;
  const placeholders = uniqueIds.map(() => "?").join(", ");
  const result = db
    .prepare(
      `UPDATE ai_generation_jobs SET entity_id = ?, updated_at = ?
       WHERE id IN (${placeholders})
         AND (entity_id IS NULL OR entity_id = ?)
         AND (? IS NULL OR created_by = ?)`,
    )
    .run(
      entityId,
      new Date().toISOString(),
      ...uniqueIds,
      entityId,
      createdBy ?? null,
      createdBy ?? null,
    );
  return Number(result.changes);
}

export function syncAiGenerationJobsForProduct(
  input: {
    ids: string[];
    entityId: string;
    createdBy?: string | null;
    selectedImageUrls: string[];
  },
  db: DatabaseSync = getDb(),
): number {
  const selectedImageUrls = new Set(input.selectedImageUrls);
  const linkedImages = db
    .prepare(
      `SELECT id, output_json FROM ai_generation_jobs
       WHERE entity_id = ? AND entity_type = 'product_image'`,
    )
    .all(input.entityId) as Array<{ id: string; output_json: string | null }>;
  const unlink = db.prepare(
    `UPDATE ai_generation_jobs
     SET entity_id = NULL, status = 'READY_FOR_REVIEW', review_notes = NULL,
         reviewed_by = NULL, updated_at = ?
     WHERE id = ? AND entity_id = ?`,
  );
  let changes = 0;
  for (const job of linkedImages) {
    const url = generatedImageUrl(job.output_json);
    if (url && selectedImageUrls.has(url)) continue;
    changes += Number(unlink.run(new Date().toISOString(), job.id, input.entityId).changes);
  }

  const ids = [...new Set(input.ids.filter(Boolean))];
  if (!ids.length) return changes;
  const placeholders = ids.map(() => "?").join(", ");
  const candidates = db
    .prepare(
      `SELECT id, entity_type, entity_id, created_by, output_json
       FROM ai_generation_jobs WHERE id IN (${placeholders})`,
    )
    .all(...ids) as Array<{
      id: string;
      entity_type: string;
      entity_id: string | null;
      created_by: string | null;
      output_json: string | null;
    }>;
  const link = db.prepare(
    `UPDATE ai_generation_jobs
     SET entity_id = ?, status = 'READY_FOR_REVIEW', review_notes = NULL,
         reviewed_by = NULL, updated_at = ?
     WHERE id = ? AND (entity_id IS NULL OR entity_id = ?)`,
  );
  for (const job of candidates) {
    if (input.createdBy && job.created_by !== input.createdBy) continue;
    if (job.entity_id && job.entity_id !== input.entityId) continue;
    if (job.entity_type === "product_image") {
      const url = generatedImageUrl(job.output_json);
      if (!url || !selectedImageUrls.has(url)) continue;
    } else if (job.entity_type !== "product_draft") {
      continue;
    }
    changes += Number(
      link.run(input.entityId, new Date().toISOString(), job.id, input.entityId).changes,
    );
  }
  return changes;
}

export function reviewLinkedAiGenerationJobs(
  entityId: string,
  decision: "APPROVED" | "REJECTED",
  reviewerId: string,
  notes: string | undefined,
  db: DatabaseSync = getDb(),
): number {
  const result = db
    .prepare(
      `UPDATE ai_generation_jobs
       SET status = ?, review_notes = ?, reviewed_by = ?, updated_at = ?
       WHERE entity_id = ?
         AND status IN ('READY_FOR_REVIEW', 'APPROVED', 'REJECTED')`,
    )
    .run(decision, notes ?? null, reviewerId, new Date().toISOString(), entityId);
  return Number(result.changes);
}

export function resetLinkedAiGenerationJobs(
  entityId: string,
  db: DatabaseSync = getDb(),
): number {
  const result = db
    .prepare(
      `UPDATE ai_generation_jobs
       SET status = 'READY_FOR_REVIEW', review_notes = NULL, reviewed_by = NULL, updated_at = ?
       WHERE entity_id = ? AND status IN ('APPROVED', 'REJECTED')`,
    )
    .run(new Date().toISOString(), entityId);
  return Number(result.changes);
}

function mapJob(row: Record<string, unknown>): AiGenerationJob {
  return {
    id: row.id as string,
    entityType: row.entity_type as string,
    entityId: (row.entity_id as string | null) ?? null,
    status: row.status as AiGenerationStatus,
    model: row.model as string,
    prompt: row.prompt as string,
    output: parseJson(row.output_json as string | null),
    reviewNotes: (row.review_notes as string | null) ?? null,
    error: (row.error as string | null) ?? null,
    createdBy: (row.created_by as string | null) ?? null,
    reviewedBy: (row.reviewed_by as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function parseJson(value: string | null) {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function generatedImageUrl(value: string | null): string | null {
  const output = parseJson(value);
  if (!output || typeof output !== "object" || !("url" in output)) return null;
  return typeof output.url === "string" ? output.url : null;
}
