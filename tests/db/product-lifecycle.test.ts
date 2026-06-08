import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import { createDatabase } from "@/lib/db/client";
import {
  createProductDraft,
  publishProduct,
  reviewProduct,
  submitProductForReview,
  updateProductDraft,
} from "@/lib/db/products";
import { createUser } from "@/lib/db/users";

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
    const draft = createProductDraft(
      {
        id: "prd_ai_test_stool",
        slug: "ai-test-oak-stool",
        sku: "ATL-AI-TEST-001",
        categorySlug: "seating",
        priceCents: 48_000,
        stock: 6,
        materials: ["Solid oak"],
        aiGenerated: true,
        aiPrompt: "A compact oak stool with softened joinery",
        createdBy: adminId,
        translations: {
          en: {
            name: "Test Oak Stool",
            description: "A compact solid-oak stool.",
          },
          ko: {
            name: "테스트 오크 스툴",
            description: "단단한 오크로 만든 컴팩트 스툴입니다.",
          },
          zh: {
            name: "测试橡木凳",
            description: "一款紧凑的实心橡木凳。",
          },
        },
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
    const draft = createProductDraft(
      {
        id: "prd_ai_review_invalidation",
        slug: "reviewed-oak-bench",
        sku: "ATL-AI-TEST-002",
        categorySlug: "seating",
        priceCents: 92_000,
        stock: 4,
        materials: ["Natural oak"],
        aiGenerated: true,
        aiPrompt: "A low oak bench with a hand-finished woven seat",
        createdBy: adminId,
        translations: {
          en: {
            name: "Reviewed Oak Bench",
            description: "A low oak bench with a hand-finished woven seat.",
          },
          ko: {
            name: "검수된 오크 벤치",
            description: "수작업으로 마감한 직조 좌판의 낮은 오크 벤치입니다.",
          },
          zh: {
            name: "审核橡木长凳",
            description: "一款采用手工编织座面的低矮橡木长凳。",
          },
        },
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
      materials: ["Smoked oak", "Paper cord"],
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
        { decision: "APPROVED", reviewerId: adminId },
        db,
      ),
    ).toBeNull();

    expect(submitProductForReview(draft.id, adminId, db)?.status).toBe("IN_REVIEW");
    expect(
      reviewProduct(
        draft.id,
        { decision: "APPROVED", reviewerId: adminId },
        db,
      )?.reviewStatus,
    ).toBe("APPROVED");
    expect(publishProduct(draft.id, adminId, db)?.status).toBe("PUBLISHED");
  });
});
