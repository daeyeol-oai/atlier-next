import type { DatabaseSync } from "node:sqlite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { POST as login } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { createDatabase } from "@/lib/db/client";

type RateLimitEntry = { count: number; resetAt: number };

function request(path: "login" | "signup", body: Record<string, unknown>) {
  return new Request(`https://atlier.test/api/auth/${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://atlier.test",
    },
    body: JSON.stringify(body),
  });
}

function clearRateLimits() {
  (
    globalThis as typeof globalThis & {
      __atlierAuthRateLimits?: Map<string, RateLimitEntry>;
    }
  ).__atlierAuthRateLimits?.clear();
}

describe("authentication input validation", () => {
  let db: DatabaseSync;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
  });

  afterEach(() => {
    clearRateLimits();
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("returns 400 for malformed login fields", async () => {
    const invalidEmail = await login(
      request("login", { email: "not-an-email", password: "valid-password" }),
    );
    const invalidPassword = await login(
      request("login", { email: "login-validation@example.com", password: "short" }),
    );

    expect(invalidEmail.status).toBe(400);
    await expect(invalidEmail.json()).resolves.toEqual({
      error: { message: "Enter a valid email address." },
    });
    expect(invalidPassword.status).toBe(400);
    await expect(invalidPassword.json()).resolves.toEqual({
      error: { message: "Password must contain 10 to 128 characters." },
    });
  });

  it("returns 400 for malformed signup fields", async () => {
    const invalidEmail = await signup(
      request("signup", {
        email: "not-an-email",
        password: "valid-password",
        name: "Valid Name",
      }),
    );
    const invalidPassword = await signup(
      request("signup", {
        email: "signup-password@example.com",
        password: "short",
        name: "Valid Name",
      }),
    );
    const invalidName = await signup(
      request("signup", {
        email: "signup-name@example.com",
        password: "valid-password",
        name: "X",
      }),
    );

    expect(invalidEmail.status).toBe(400);
    expect(invalidPassword.status).toBe(400);
    expect(invalidName.status).toBe(400);
  });

  it("keeps structurally valid but incorrect credentials generic", async () => {
    const response = await login(
      request("login", {
        email: "missing-user@example.com",
        password: "not-the-password",
      }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { message: "Email or password is incorrect." },
    });
  });
});
