import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { GET as getProduct } from "@/app/api/products/[slug]/route";
import { hashPassword } from "@/lib/auth/password";
import { createDatabase } from "@/lib/db/client";
import {
  archiveProduct,
  createProductDraft,
  publishProduct,
  reviewProduct,
  submitProductForReview,
} from "@/lib/db/products";
import { createUser } from "@/lib/db/users";

function request(slug: string) {
  return getProduct(new Request(`https://atlier.test/api/products/${slug}?locale=en`), {
    params: Promise.resolve({ slug }),
  });
}

describe("public product visibility", () => {
  let db: DatabaseSync;
  let adminId: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    adminId = createUser(
      {
        email: "visibility-admin@example.com",
        name: "Visibility Admin",
        passwordHash: hashPassword("VisibilityAdmin!2026"),
        role: "ADMIN",
      },
      db,
    ).id;
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("returns 404 for draft and archived slugs while serving the published state", async () => {
    const product = createProductDraft(
      {
        id: "prd_visibility_test",
        slug: "visibility-test-console",
        sku: "ATL-VIS-001",
        categorySlug: "storage",
        priceCents: 145_000,
        stock: 2,
        materials: ["Oak"],
        aiGenerated: true,
        createdBy: adminId,
        translations: {
          en: {
            name: "Visibility Test Console",
            description: "A narrow oak console used to verify storefront visibility.",
          },
          ko: {
            name: "공개 상태 테스트 콘솔",
            description: "스토어 공개 상태를 검증하기 위한 폭이 좁은 오크 콘솔입니다.",
          },
          zh: {
            name: "可见性测试玄关桌",
            description: "一款用于验证商店可见状态的窄型橡木玄关桌。",
          },
        },
      },
      db,
    );

    expect((await request(product.slug)).status).toBe(404);

    expect(submitProductForReview(product.id, adminId, db)?.status).toBe("IN_REVIEW");
    expect(
      reviewProduct(
        product.id,
        { decision: "APPROVED", reviewerId: adminId },
        db,
      )?.reviewStatus,
    ).toBe("APPROVED");
    expect(publishProduct(product.id, adminId, db)?.status).toBe("PUBLISHED");

    const publishedResponse = await request(product.slug);
    const publishedPayload = await publishedResponse.json();
    expect(publishedResponse.status).toBe(200);
    expect(publishedPayload.product).toMatchObject({
      id: product.id,
      slug: product.slug,
      status: "published",
    });

    expect(archiveProduct(product.id, adminId, db)?.status).toBe("ARCHIVED");
    expect((await request(product.slug)).status).toBe(404);
  });

  it("does not expose an archived database product through the static catalog fallback", async () => {
    const slug = "hida-cord-chair";

    expect((await request(slug)).status).toBe(200);
    expect(archiveProduct("prd_hida_chair", adminId, db)?.status).toBe("ARCHIVED");
    expect((await request(slug)).status).toBe(404);
  });
});
