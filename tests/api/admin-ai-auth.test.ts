import type { DatabaseSync } from "node:sqlite";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { POST as createAiDraft } from "@/app/api/admin/products/ai-draft/route";
import { hashPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createDatabase } from "@/lib/db/client";
import { createUser } from "@/lib/db/users";

function draftRequest(input: { token?: string; origin?: string } = {}) {
  return new Request("https://atlier.test/api/admin/products/ai-draft", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(input.origin ? { origin: input.origin } : {}),
      ...(input.token
        ? { cookie: `${SESSION_COOKIE}=${encodeURIComponent(input.token)}` }
        : {}),
    },
    body: JSON.stringify({
      prompt:
        "A compact solid-oak lounge chair with woven linen and softened joinery.",
    }),
  });
}

describe("AI Product Studio authorization", () => {
  let db: DatabaseSync;
  let customerToken: string;
  let adminToken: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    const customer = createUser(
      {
        email: "ai-customer@example.com",
        name: "AI Customer",
        passwordHash: hashPassword("AiCustomer!2026"),
      },
      db,
    );
    const admin = createUser(
      {
        email: "ai-admin@example.com",
        name: "AI Admin",
        passwordHash: hashPassword("AiAdminPass!2026"),
        role: "ADMIN",
      },
      db,
    );
    customerToken = createSession(customer.id, {}, db).token;
    adminToken = createSession(admin.id, {}, db).token;
  });

  beforeEach(() => {
    vi.stubEnv("OPENAI_DEMO_MODE", "1");
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("rejects anonymous and non-admin sessions", async () => {
    const anonymous = await createAiDraft(
      draftRequest({ origin: "https://atlier.test" }),
    );
    const customer = await createAiDraft(
      draftRequest({ token: customerToken, origin: "https://atlier.test" }),
    );

    expect(anonymous.status).toBe(401);
    expect(customer.status).toBe(403);
  });

  it("rejects a valid administrator session from another origin", async () => {
    const response = await createAiDraft(
      draftRequest({ token: adminToken, origin: "https://malicious.example" }),
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      error: { message: "Cross-origin request rejected." },
    });
  });

  it("returns a tri-lingual review draft for an authorized same-origin admin", async () => {
    const response = await createAiDraft(
      draftRequest({ token: adminToken, origin: "https://atlier.test" }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      demo: true,
      model: null,
      draft: {
        translations: {
          en: { name: expect.any(String) },
          ko: { name: expect.any(String) },
          zh: { name: expect.any(String) },
        },
      },
    });
  });
});
