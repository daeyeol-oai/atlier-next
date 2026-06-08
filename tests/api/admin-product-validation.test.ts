import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as productAction } from "@/app/api/admin/products/[id]/route";
import { POST as createProduct } from "@/app/api/admin/products/route";
import { hashPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createDatabase } from "@/lib/db/client";
import { createUser } from "@/lib/db/users";

describe("admin product validation", () => {
  let db: DatabaseSync;
  let cookie: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    const admin = createUser(
      {
        email: "product-validation@example.com",
        name: "Product Validation",
        passwordHash: hashPassword("ProductValidation!2026"),
        role: "ADMIN",
      },
      db,
    );
    cookie = `${SESSION_COOKIE}=${encodeURIComponent(createSession(admin.id, {}, db).token)}`;
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("returns 400 for an unknown catalog category", async () => {
    const response = await createProduct(new Request("https://atlier.test/api/admin/products", {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: "https://atlier.test" },
      body: JSON.stringify({
        draft: {
          sku: "ATL-INVALID-CATEGORY",
          category: "Sculptures",
          material: "Oak",
          finish: "Natural oil",
          dimensions: "W 50 × D 50 × H 50 cm",
          price: 900,
          stock: 2,
          leadTimeWeeks: 4,
          translations: {
            en: localizedCopy("Test piece", "Oak", "Natural oil", "W 50 × D 50 × H 50 cm", "4 weeks", "Use a dry cloth."),
            ko: localizedCopy("테스트 제품", "오크", "내추럴 오일", "너비 50 × 깊이 50 × 높이 50 cm", "4주", "마른 천으로 닦으세요."),
            zh: localizedCopy("测试产品", "橡木", "天然木蜡油", "宽 50 × 深 50 × 高 50 cm", "4 周", "使用干布擦拭。"),
          },
          images: [],
        },
      }),
    }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { message: "The product draft is incomplete." },
    });
  });

  it("requires a completed review attestation for approval", async () => {
    const response = await productAction(
      new Request("https://atlier.test/api/admin/products/missing", {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin: "https://atlier.test" },
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ id: "missing" }) },
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { message: "Invalid product workflow action." },
    });
  });
});

function localizedCopy(
  name: string,
  material: string,
  finish: string,
  dimensions: string,
  leadTime: string,
  care: string,
) {
  return {
    name,
    shortDescription: "A complete localized product summary.",
    description: "A complete localized product description for validation testing.",
    story: "A complete localized studio story for validation testing.",
    material,
    finish,
    dimensions,
    leadTime,
    care,
  };
}
