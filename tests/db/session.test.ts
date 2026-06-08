import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import {
  AuthenticationError,
  AuthorizationError,
  createSession,
  getSession,
  getSessionTokenFromRequest,
  requireRole,
  requireUser,
  revokeSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { createDatabase } from "@/lib/db/client";
import { createUser, updateUserRole } from "@/lib/db/users";

describe("session authentication and RBAC", () => {
  let db: DatabaseSync;
  let userId: string;
  let token: string;
  let request: Request;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    const user = createUser(
      {
        email: "session@example.com",
        name: "Session Customer",
        passwordHash: hashPassword("SessionPass!2026"),
      },
      db,
    );
    userId = user.id;
    const session = createSession(
      user.id,
      { userAgent: "Vitest", ipAddress: "127.0.0.1" },
      db,
    );
    token = session.token;
    request = new Request("https://atlier.test/account", {
      headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` },
    });
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("stores only a one-way token hash and resolves the cookie to a safe user", async () => {
    const row = db
      .prepare(
        "SELECT token_hash, user_agent, ip_address FROM sessions WHERE user_id = ?",
      )
      .get(userId) as {
      token_hash: string;
      user_agent: string;
      ip_address: string;
    };

    expect(row.token_hash).not.toBe(token);
    expect(row.token_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(row).toMatchObject({ user_agent: "Vitest", ip_address: "127.0.0.1" });
    await expect(getSession(request)).resolves.toMatchObject({
      id: userId,
      email: "session@example.com",
      role: "CUSTOMER",
    });
    expect(getSessionTokenFromRequest(request)).toBe(token);
  });

  it("distinguishes missing authentication from insufficient authorization", async () => {
    await expect(
      requireUser(new Request("https://atlier.test/account")),
    ).rejects.toBeInstanceOf(AuthenticationError);
    await expect(requireRole(request, "ADMIN")).rejects.toBeInstanceOf(
      AuthorizationError,
    );

    updateUserRole(userId, "ADMIN", db);
    await expect(requireRole(request, "ADMIN")).resolves.toMatchObject({
      id: userId,
      role: "ADMIN",
    });
  });

  it("uses HttpOnly, same-site cookies and removes revoked sessions", async () => {
    const options = sessionCookieOptions(new Date(Date.now() + 60_000));
    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    expect(options.maxAge).toBeGreaterThan(0);

    revokeSessionToken(token, db);
    await expect(getSession(request)).resolves.toBeNull();
  });
});
