import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as createAiImage } from "@/app/api/admin/products/ai-image/route";
import { hashPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createDatabase } from "@/lib/db/client";
import { createUser } from "@/lib/db/users";

function imageRequest(input: { token?: string; origin?: string } = {}) {
  return new Request("https://atlier.test/api/admin/products/ai-image", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: input.origin ?? "https://atlier.test",
      ...(input.token
        ? { cookie: `${SESSION_COOKIE}=${encodeURIComponent(input.token)}` }
        : {}),
    },
    body: JSON.stringify({
      productName: "Sora Lounge Chair",
      prompt:
        "Solid white oak lounge chair with a woven linen seat, softened joinery, and honest material texture.",
      view: "hero",
    }),
  });
}

describe("AI Product Studio image authorization", () => {
  let db: DatabaseSync;
  let customerToken: string;
  let adminToken: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    const customer = createUser(
      {
        email: "image-customer@example.com",
        name: "Image Customer",
        passwordHash: hashPassword("ImageCustomer!2026"),
      },
      db,
    );
    const admin = createUser(
      {
        email: "image-admin@example.com",
        name: "Image Admin",
        passwordHash: hashPassword("ImageAdminPass!2026"),
        role: "ADMIN",
      },
      db,
    );
    customerToken = createSession(customer.id, {}, db).token;
    adminToken = createSession(admin.id, {}, db).token;
  });

  beforeEach(() => {
    vi.stubEnv("OPENAI_DEMO_MODE", "1");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("rejects anonymous, non-admin, and cross-origin administrator requests", async () => {
    const anonymous = await createAiImage(imageRequest());
    const customer = await createAiImage(
      imageRequest({ token: customerToken }),
    );
    const crossOriginAdmin = await createAiImage(
      imageRequest({
        token: adminToken,
        origin: "https://malicious.example",
      }),
    );

    expect(anonymous.status).toBe(401);
    expect(customer.status).toBe(403);
    expect(crossOriginAdmin.status).toBe(403);
  });

  it("returns a reviewable demo image only for a same-origin administrator", async () => {
    const response = await createAiImage(
      imageRequest({ token: adminToken }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      image: {
        url: "/images/products/hida-chair.png",
        demo: true,
        model: null,
        provenanceId: null,
      },
    });
  });
});
