import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import { createAiGenerationJob } from "@/lib/db/ai-generation";
import { createDatabase } from "@/lib/db/client";
import {
  createProductDraft,
  publishProduct,
  reviewProduct,
  submitProductForReview,
  updateProductDraft,
} from "@/lib/db/products";
import { createUser } from "@/lib/db/users";

const completedChecks = {
  accuracy: true,
  localization: true,
  images: true,
  pricing: true,
} as const;

describe("AI product review lifecycle", () => {
  let db: DatabaseSync;
  let adminId: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    adminId = createUser(
      {
        email: "catalog-admin@example.com",
        name: "Catalog Admin",
        passwordHash: hashPassword("CatalogAdmin!2026"),
        role: "ADMIN",
      },
      db,
    ).id;
  });

  afterAll(() => {
    db.close();
  });

  it("blocks publication until an AI draft is submitted and approved", () => {
    const generation = createGenerationJob("stool", adminId, db);
    const draft = createProductDraft(
      {
        id: "prd_ai_test_stool",
        slug: "ai-test-oak-stool",
        sku: "ATL-AI-TEST-001",
        categorySlug: "seating",
        priceCents: 48_000,
        stock: 6,
        dimensions: { display: "W 42 × D 42 × H 46 cm", finish: "Natural oil", leadTime: "4 weeks" },
        materials: ["Solid oak"],
        aiGenerated: true,
        aiGenerationJobIds: [generation.id],
        aiPrompt: "A compact oak stool with softened joinery",
        createdBy: adminId,
        translations: {
          en: reviewableCopy("Test Oak Stool", "A compact solid-oak stool.", "Solid oak", "Natural oil", "W 42 × D 42 × H 46 cm", "4 weeks", "Use a dry cloth."),
          ko: reviewableCopy("테스트 오크 스툴", "단단한 오크로 만든 컴팩트 스툴입니다.", "솔리드 오크", "내추럴 오일", "너비 42 × 깊이 42 × 높이 46 cm", "4주", "마른 천으로 닦으세요."),
          zh: reviewableCopy("测试橡木凳", "一款紧凑的实心橡木凳。", "实心橡木", "天然木蜡油", "宽 42 × 深 42 × 高 46 cm", "4 周", "使用干布擦拭。"),
        },
        images: [{
          url: "/images/test-stool.png",
          alt: { en: "Oak stool", ko: "오크 스툴", zh: "橡木凳" },
        }],
      },
      db,
    );

    expect(draft).toMatchObject({
      status: "DRAFT",
      aiGenerated: true,
      reviewStatus: "PENDING",
    });
    expect(publishProduct(draft.id, adminId, db)).toBeNull();

    expect(submitProductForReview(draft.id, adminId, db)).toMatchObject({
      status: "IN_REVIEW",
      reviewStatus: "PENDING",
    });
    expect(
      reviewProduct(
        draft.id,
        {
          decision: "APPROVED",
          notes: "Localized copy, claims, price, and imagery verified.",
          reviewerId: adminId,
          checks: completedChecks,
        },
        db,
      ),
    ).toMatchObject({ reviewStatus: "APPROVED" });
    expect(publishProduct(draft.id, adminId, db)).toMatchObject({
      status: "PUBLISHED",
      reviewStatus: "APPROVED",
    });
  });

  it("invalidates approval and publication after a material product edit", () => {
    const generation = createGenerationJob("bench", adminId, db);
    const draft = createProductDraft(
      {
        id: "prd_ai_review_invalidation",
        slug: "reviewed-oak-bench",
        sku: "ATL-AI-TEST-002",
        categorySlug: "seating",
        priceCents: 92_000,
        stock: 4,
        dimensions: { display: "W 120 × D 42 × H 44 cm", finish: "Natural oil", leadTime: "5 weeks" },
        materials: ["Natural oak"],
        aiGenerated: true,
        aiGenerationJobIds: [generation.id],
        aiPrompt: "A low oak bench with a hand-finished woven seat",
        createdBy: adminId,
        translations: {
          en: reviewableCopy("Reviewed Oak Bench", "A low oak bench with a hand-finished woven seat.", "Natural oak", "Natural oil", "W 120 × D 42 × H 44 cm", "5 weeks", "Use a dry cloth."),
          ko: reviewableCopy("검수된 오크 벤치", "수작업으로 마감한 직조 좌판의 낮은 오크 벤치입니다.", "내추럴 오크", "내추럴 오일", "너비 120 × 깊이 42 × 높이 44 cm", "5주", "마른 천으로 닦으세요."),
          zh: reviewableCopy("审核橡木长凳", "一款采用手工编织座面的低矮橡木长凳。", "天然橡木", "天然木蜡油", "宽 120 × 深 42 × 高 44 cm", "5 周", "使用干布擦拭。"),
        },
        images: [{
          url: "/images/test-bench.png",
          alt: { en: "Oak bench", ko: "오크 벤치", zh: "橡木长凳" },
        }],
      },
      db,
    );

    expect(submitProductForReview(draft.id, adminId, db)?.status).toBe("IN_REVIEW");
    expect(
      reviewProduct(
        draft.id,
        {
          decision: "APPROVED",
          notes: "Claims, price, copy, and imagery approved.",
          reviewerId: adminId,
          checks: completedChecks,
        },
        db,
      )?.reviewStatus,
    ).toBe("APPROVED");
    expect(publishProduct(draft.id, adminId, db)?.status).toBe("PUBLISHED");

    const edited = updateProductDraft(
      draft.id,
      {
        priceCents: 96_000,
        materials: ["Smoked oak", "Paper cord"],
      },
      adminId,
      db,
    );
    const persisted = db
      .prepare(
        `SELECT status, ai_review_status, review_notes, reviewed_by, published_at
         FROM products WHERE id = ?`,
      )
      .get(draft.id) as {
      status: string;
      ai_review_status: string;
      review_notes: string | null;
      reviewed_by: string | null;
      published_at: string | null;
    };

    expect(edited).toMatchObject({
      priceCents: 96_000,
      materials: ["Natural oak"],
      status: "DRAFT",
      reviewStatus: "PENDING",
    });
    expect(persisted).toEqual({
      status: "DRAFT",
      ai_review_status: "PENDING",
      review_notes: null,
      reviewed_by: null,
      published_at: null,
    });
    expect(publishProduct(draft.id, adminId, db)).toBeNull();
    expect(
      reviewProduct(
        draft.id,
        { decision: "APPROVED", reviewerId: adminId, checks: completedChecks },
        db,
      ),
    ).toBeNull();

    expect(submitProductForReview(draft.id, adminId, db)?.status).toBe("IN_REVIEW");
    expect(
      reviewProduct(
        draft.id,
        { decision: "APPROVED", reviewerId: adminId, checks: completedChecks },
        db,
      )?.reviewStatus,
    ).toBe("APPROVED");
    expect(publishProduct(draft.id, adminId, db)?.status).toBe("PUBLISHED");
  });
});

function createGenerationJob(suffix: string, adminId: string, db: DatabaseSync) {
  return createAiGenerationJob(
    {
      entityType: "product_draft",
      model: "gpt-5.5",
      prompt: `AI product draft ${suffix}`,
      output: { responseId: `resp_${suffix}` },
      createdBy: adminId,
    },
    db,
  );
}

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
