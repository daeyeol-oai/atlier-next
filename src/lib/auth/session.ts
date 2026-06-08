import "server-only";

import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db/client";
import type { SessionUser, UserRole } from "@/lib/db/types";

export const SESSION_COOKIE = "atlier_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

export class AuthenticationError extends Error {
  readonly status = 401;
}

export class AuthorizationError extends Error {
  readonly status = 403;
}

export interface CreatedSession {
  token: string;
  expiresAt: Date;
  user: SessionUser;
}

export function createSession(
  userId: string,
  metadata: { userAgent?: string | null; ipAddress?: string | null } = {},
  db: DatabaseSync = getDb(),
): CreatedSession {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1_000);
  db.prepare(
    `INSERT INTO sessions
      (id, token_hash, user_id, expires_at, created_at, last_seen_at, user_agent, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    hashSessionToken(token),
    userId,
    expiresAt.toISOString(),
    now.toISOString(),
    now.toISOString(),
    metadata.userAgent ?? null,
    metadata.ipAddress ?? null,
  );
  const user = getSessionUserByToken(token, db);
  if (!user) throw new Error("Unable to create session.");
  return { token, expiresAt, user };
}

export async function getSession(
  request?: Request,
  db: DatabaseSync = getDb(),
): Promise<SessionUser | null> {
  const token = request
    ? getCookieValue(request.headers.get("cookie"), SESSION_COOKIE)
    : (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSessionUserByToken(token, db);
}

export async function requireUser(
  request?: Request,
  db: DatabaseSync = getDb(),
): Promise<SessionUser> {
  const user = await getSession(request, db);
  if (!user) throw new AuthenticationError("Sign in is required.");
  return user;
}

export async function requireRole(
  request: Request | undefined,
  roles: UserRole | UserRole[],
  db: DatabaseSync = getDb(),
): Promise<SessionUser> {
  const user = await requireUser(request, db);
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(user.role)) throw new AuthorizationError("You do not have permission.");
  return user;
}

export async function requireAdmin(
  request?: Request,
  db: DatabaseSync = getDb(),
): Promise<SessionUser> {
  return requireRole(request, "ADMIN", db);
}

export function revokeSessionToken(token: string, db: DatabaseSync = getDb()): void {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashSessionToken(token));
}

export function revokeAllUserSessions(userId: string, db: DatabaseSync = getDb()): void {
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

export function getSessionTokenFromRequest(request: Request): string | null {
  return getCookieValue(request.headers.get("cookie"), SESSION_COOKIE);
}

export function sessionCookieOptions(expiresAt?: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    ...(expiresAt
      ? { expires: expiresAt, maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1_000)) }
      : { expires: new Date(0), maxAge: 0 }),
  };
}

function getSessionUserByToken(token: string, db: DatabaseSync = getDb()): SessionUser | null {
  const now = new Date().toISOString();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.locale, s.id AS session_id, s.last_seen_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashSessionToken(token), now) as
    | (SessionUser & { session_id: string; last_seen_at: string })
    | undefined;
  if (!row) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ? OR expires_at <= ?").run(
      hashSessionToken(token),
      now,
    );
    return null;
  }

  if (Date.now() - Date.parse(row.last_seen_at) > 5 * 60 * 1_000) {
    db.prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?").run(now, row.session_id);
  }
  return { id: row.id, email: row.email, name: row.name, role: row.role, locale: row.locale };
}

function hashSessionToken(token: string): string {
  return createHmac("sha256", getAuthSecret()).update(token).digest("hex");
}

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && (process.env.NODE_ENV !== "production" || configured.length >= 32)) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET with at least 32 characters is required in production.");
  }
  return "atlier-development-only-secret-change-me";
}

function getCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const entry of cookieHeader.split(";")) {
    const [key, ...parts] = entry.trim().split("=");
    if (key === name) return decodeURIComponent(parts.join("="));
  }
  return null;
}
