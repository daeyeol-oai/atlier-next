import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb } from "@/lib/db/client";
import type { ImprovementStatus } from "@/lib/db/types";

export interface SiteImprovementRequest {
  id: string;
  createdBy: string | null;
  prompt: string;
  idempotencyKey: string | null;
  status: ImprovementStatus;
  githubIssueNumber: number | null;
  githubIssueUrl: string | null;
  title: string | null;
  specMarkdown: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateImprovementRequestInput {
  createdBy?: string | null;
  prompt: string;
  idempotencyKey?: string | null;
}

export type ImprovementRequestPatch = Partial<
  Pick<
    SiteImprovementRequest,
    "status" | "githubIssueNumber" | "githubIssueUrl" | "title" | "specMarkdown" | "error"
  >
>;

export function createImprovementRequest(
  input: CreateImprovementRequestInput,
  db: DatabaseSync = getDb(),
): SiteImprovementRequest {
  if (input.idempotencyKey) {
    const existing = getImprovementRequestByIdempotencyKey(input.idempotencyKey, db);
    if (existing) return existing;
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO site_improvement_requests
      (id, created_by, prompt, idempotency_key, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'DRAFT', ?, ?)`,
  ).run(id, input.createdBy ?? null, input.prompt.trim(), input.idempotencyKey ?? null, now, now);
  return getImprovementRequestById(id, db) as SiteImprovementRequest;
}

export function getImprovementRequestById(
  id: string,
  db: DatabaseSync = getDb(),
): SiteImprovementRequest | null {
  const row = db.prepare("SELECT * FROM site_improvement_requests WHERE id = ?").get(id);
  return row ? mapImprovement(row) : null;
}

export function getImprovementRequestByIdempotencyKey(
  key: string,
  db: DatabaseSync = getDb(),
): SiteImprovementRequest | null {
  const row = db
    .prepare("SELECT * FROM site_improvement_requests WHERE idempotency_key = ?")
    .get(key);
  return row ? mapImprovement(row) : null;
}

export function updateImprovementRequest(
  id: string,
  patch: ImprovementRequestPatch,
  db: DatabaseSync = getDb(),
): SiteImprovementRequest | null {
  const current = getImprovementRequestById(id, db);
  if (!current) return null;

  const next = { ...current, ...patch };
  db.prepare(
    `UPDATE site_improvement_requests SET
       status = ?, github_issue_number = ?, github_issue_url = ?, title = ?,
       spec_markdown = ?, error = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    next.status,
    next.githubIssueNumber,
    next.githubIssueUrl,
    next.title,
    next.specMarkdown,
    next.error,
    new Date().toISOString(),
    id,
  );
  return getImprovementRequestById(id, db);
}

export function listImprovementRequests(
  options: { limit?: number; status?: ImprovementStatus } = {},
  db: DatabaseSync = getDb(),
): SiteImprovementRequest[] {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  return db
    .prepare(
      `SELECT * FROM site_improvement_requests
       WHERE (? IS NULL OR status = ?)
       ORDER BY created_at DESC LIMIT ?`,
    )
    .all(options.status ?? null, options.status ?? null, limit)
    .map(mapImprovement);
}

function mapImprovement(row: Record<string, unknown>): SiteImprovementRequest {
  return {
    id: row.id as string,
    createdBy: (row.created_by as string | null) ?? null,
    prompt: row.prompt as string,
    idempotencyKey: (row.idempotency_key as string | null) ?? null,
    status: row.status as ImprovementStatus,
    githubIssueNumber: (row.github_issue_number as number | null) ?? null,
    githubIssueUrl: (row.github_issue_url as string | null) ?? null,
    title: (row.title as string | null) ?? null,
    specMarkdown: (row.spec_markdown as string | null) ?? null,
    error: (row.error as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}
