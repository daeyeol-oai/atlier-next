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
        dimensions: { display: "W 110 × D 34 × H 78 cm", finish: "Natural oil", leadTime: "4 weeks" },
        materials: ["Oak"],
        aiGenerated: false,
        createdBy: adminId,
        translations: {
          en: reviewableCopy("Visibility Test Console", "A narrow oak console used to verify storefront visibility.", "Oak", "Natural oil", "W 110 × D 34 × H 78 cm", "4 weeks", "Use a dry cloth."),
          ko: reviewableCopy("공개 상태 테스트 콘솔", "스토어 공개 상태를 검증하기 위한 폭이 좁은 오크 콘솔입니다.", "오크", "내추럴 오일", "너비 110 × 깊이 34 × 높이 78 cm", "4주", "마른 천으로 닦으세요."),
          zh: reviewableCopy("可见性测试玄关桌", "一款用于验证商店可见状态的窄型橡木玄关桌。", "橡木", "天然木蜡油", "宽 110 × 深 34 × 高 78 cm", "4 周", "使用干布擦拭。"),
        },
        images: [{
          url: "/images/test-console.png",
          alt: { en: "Oak console", ko: "오크 콘솔", zh: "橡木玄关桌" },
        }],
      },
      db,
    );

    expect((await request(product.slug)).status).toBe(404);

    expect(submitProductForReview(product.id, adminId, db)?.status).toBe("IN_REVIEW");
    expect(
      reviewProduct(
        product.id,
        {
          decision: "APPROVED",
          reviewerId: adminId,
          checks: { accuracy: true, localization: true, images: true, pricing: true },
        },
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

function reviewableCopy(
  name: string,
  description: string,
  material: string,
  finish: string,
  dimensions: string,
  leadTime: string,
  care: string,
) {
  return {
    name,
    shortDescription: description,
    description,
    story: `${description} Reviewed studio story.`,
    material: [material],
    finish,
    dimensions,
    leadTime,
    care,
  };
}
