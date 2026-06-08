import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb } from "@/lib/db/client";
import type { SessionUser, SupportedLocale, UserRole } from "@/lib/db/types";

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: UserRole;
  locale: SupportedLocale;
  created_at: string;
  updated_at: string;
}

export interface UserWithPassword extends SessionUser {
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
  role?: UserRole;
  locale?: SupportedLocale;
}

export function createUser(input: CreateUserInput, db: DatabaseSync = getDb()): SessionUser {
  const id = randomUUID();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, role, locale, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    email,
    input.name.trim(),
    input.passwordHash,
    input.role ?? "CUSTOMER",
    input.locale ?? "en",
    now,
    now,
  );
  return getUserById(id, db) as SessionUser;
}

export function getUserByEmail(email: string, db: DatabaseSync = getDb()): UserWithPassword | null {
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email)) as
    | UserRow
    | undefined;
  return row ? mapUserWithPassword(row) : null;
}

export function getUserById(id: string, db: DatabaseSync = getDb()): SessionUser | null {
  const row = db
    .prepare("SELECT id, email, name, role, locale FROM users WHERE id = ?")
    .get(id) as SessionUser | undefined;
  return row ?? null;
}

export function updateUserRole(
  id: string,
  role: UserRole,
  db: DatabaseSync = getDb(),
): SessionUser | null {
  db.prepare("UPDATE users SET role = ?, updated_at = ? WHERE id = ?").run(
    role,
    new Date().toISOString(),
    id,
  );
  return getUserById(id, db);
}

export function updateUserLocale(
  id: string,
  locale: SupportedLocale,
  db: DatabaseSync = getDb(),
): SessionUser | null {
  db.prepare("UPDATE users SET locale = ?, updated_at = ? WHERE id = ?").run(
    locale,
    new Date().toISOString(),
    id,
  );
  return getUserById(id, db);
}

export function listUsers(
  options: { limit?: number; offset?: number; query?: string } = {},
  db: DatabaseSync = getDb(),
): Array<SessionUser & { createdAt: string; updatedAt: string }> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const offset = Math.max(options.offset ?? 0, 0);
  const query = `%${options.query?.trim() ?? ""}%`;
  const rows = db
    .prepare(
      `SELECT id, email, name, role, locale, created_at, updated_at
       FROM users
       WHERE (? = '%%' OR email LIKE ? OR name LIKE ?)
       ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    )
    .all(query, query, query, limit, offset) as unknown as Array<
    SessionUser & { created_at: string; updated_at: string }
  >;

  return rows.map(({ created_at, updated_at, ...user }) => ({
    ...user,
    createdAt: created_at,
    updatedAt: updated_at,
  }));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function mapUserWithPassword(row: UserRow): UserWithPassword {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    locale: row.locale,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
