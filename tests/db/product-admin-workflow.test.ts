import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import { createAiGenerationJob, getAiGenerationJob } from "@/lib/db/ai-generation";
import { createDatabase } from "@/lib/db/client";
import {
  archiveProduct,
  createProductDraft,
  getProductById,
  listProducts,
  publishProduct,
  restoreProductToDraft,
  reviewProduct,
  submitProductForReview,
  updateProductDraft,
} from "@/lib/db/products";
import { createUser } from "@/lib/db/users";

describe("admin product workflow integrity", () => {
  let db: DatabaseSync;
  let adminId: string;

  beforeEach(() => {
    db = createDatabase(":memory:");
    adminId = createUser(
      {
        email: "workflow-admin@example.com",
        name: "Workflow Admin",
        passwordHash: hashPassword("WorkflowAdmin!2026"),
        role: "ADMIN",
      },
      db,
    ).id;
  });

  afterEach(() => db.close());

  it("records audit events only for valid review transitions", () => {
    const product = createDraft("transition", db, adminId);
    const auditCount = () => Number(
      (db.prepare("SELECT COUNT(*) AS count FROM audit_events").get() as { count: number }).count,
    );

    const beforeInvalidReview = auditCount();
    expect(
      reviewProduct(
        product.id,
        { decision: "APPROVED", reviewerId: adminId, notes: "Too early" },
        db,
      ),
    ).toBeNull();
    expect(auditCount()).toBe(beforeInvalidReview);

    expect(submitProductForReview(product.id, adminId, db)?.status).toBe("IN_REVIEW");
    const afterSubmit = auditCount();
    expect(submitProductForReview(product.id, adminId, db)).toBeNull();
    expect(auditCount()).toBe(afterSubmit);
  });

  it("archives a published product and restores it only as an unapproved draft", () => {
    const product = createDraft("archive", db, adminId);
    expect(submitProductForReview(product.id, adminId, db)).not.toBeNull();
    expect(
      reviewProduct(
        product.id,
        { decision: "APPROVED", reviewerId: adminId, notes: "Verified" },
        db,
      ),
    ).not.toBeNull();
    expect(publishProduct(product.id, adminId, db)?.status).toBe("PUBLISHED");

    expect(archiveProduct(product.id, adminId, db)).toMatchObject({
      status: "ARCHIVED",
      reviewStatus: "PENDING",
    });
    expect(listProducts({ status: "PUBLISHED" }, db).some((item) => item.id === product.id)).toBe(false);
    expect(archiveProduct(product.id, adminId, db)).toBeNull();

    expect(restoreProductToDraft(product.id, adminId, db)).toMatchObject({
      status: "DRAFT",
      reviewStatus: "PENDING",
    });
    expect(publishProduct(product.id, adminId, db)).toBeNull();
    expect(restoreProductToDraft(product.id, adminId, db)).toBeNull();
  });

  it("links AI provenance to the product and reviews it with the product", () => {
    const generation = createAiGenerationJob(
      {
        entityType: "product_draft",
        model: "gpt-5.5",
        prompt: "A restrained oak reading chair",
        output: { responseId: "resp_test" },
        createdBy: adminId,
      },
      db,
    );
    const product = createDraft("provenance", db, adminId, [generation.id]);

    expect(getAiGenerationJob(generation.id, db)).toMatchObject({
      entityId: product.id,
      status: "READY_FOR_REVIEW",
    });
    expect(submitProductForReview(product.id, adminId, db)).not.toBeNull();
    expect(
      reviewProduct(
        product.id,
        { decision: "APPROVED", reviewerId: adminId, notes: "Output and edits verified" },
        db,
      ),
    ).not.toBeNull();
    expect(getAiGenerationJob(generation.id, db)).toMatchObject({
      entityId: product.id,
      status: "APPROVED",
      reviewedBy: adminId,
      reviewNotes: "Output and edits verified",
    });

    expect(updateProductDraft(product.id, { stock: 3 }, adminId, db)).toMatchObject({
      status: "DRAFT",
      reviewStatus: "PENDING",
    });
    expect(getAiGenerationJob(generation.id, db)).toMatchObject({
      entityId: product.id,
      status: "READY_FOR_REVIEW",
      reviewedBy: null,
      reviewNotes: null,
    });
  });

  it("returns localized materials and specifications from SQLite", () => {
    const product = createProductDraft(
      {
        id: "prd_localized_specs",
        slug: "localized-specs",
        sku: "ATL-LOCALIZED-SPECS",
        categorySlug: "seating",
        priceCents: 120_000,
        aiGenerated: true,
        createdBy: adminId,
        translations: {
          en: localizedCopy("Oak", "Natural oil", "W 60 × D 60 × H 70 cm", "4 weeks", "Dry cloth"),
          ko: localizedCopy("솔리드 오크", "내추럴 오일", "너비 60 × 깊이 60 × 높이 70 cm", "4주", "마른 천으로 닦으세요"),
          zh: localizedCopy("实心橡木", "天然木蜡油", "宽 60 × 深 60 × 高 70 cm", "4 周", "使用干布擦拭"),
        },
      },
      db,
    );

    expect(getProductById(product.id, "ko", db)).toMatchObject({
      materials: ["솔리드 오크"],
      finish: "내추럴 오일",
      localizedDimensions: "너비 60 × 깊이 60 × 높이 70 cm",
      leadTime: "4주",
      care: "마른 천으로 닦으세요",
    });
    expect(getProductById(product.id, "zh", db)).toMatchObject({
      materials: ["实心橡木"],
      finish: "天然木蜡油",
      localizedDimensions: "宽 60 × 深 60 × 高 70 cm",
      leadTime: "4 周",
      care: "使用干布擦拭",
    });
  });
});

function createDraft(
  suffix: string,
  db: DatabaseSync,
  adminId: string,
  aiGenerationJobIds: string[] = [],
) {
  return createProductDraft(
    {
      id: `prd_${suffix}`,
      slug: `product-${suffix}`,
      sku: `ATL-${suffix.toUpperCase()}`,
      categorySlug: "seating",
      priceCents: 90_000,
      aiGenerated: true,
      aiGenerationJobIds,
      createdBy: adminId,
      translations: {
        en: localizedCopy("Oak", "Natural oil", "W 50 × D 50 × H 50 cm", "4 weeks", "Dry cloth"),
        ko: localizedCopy("오크", "내추럴 오일", "너비 50 × 깊이 50 × 높이 50 cm", "4주", "마른 천으로 닦으세요"),
        zh: localizedCopy("橡木", "天然木蜡油", "宽 50 × 深 50 × 高 50 cm", "4 周", "使用干布擦拭"),
      },
    },
    db,
  );
}

function localizedCopy(
  material: string,
  finish: string,
  dimensions: string,
  leadTime: string,
  care: string,
) {
  return {
    name: `Test piece ${material}`,
    shortDescription: "A restrained test product.",
    description: "A restrained product used to verify the administrative workflow.",
    story: "Created for workflow verification and reviewed before publication.",
    material: [material],
    finish,
    dimensions,
    leadTime,
    care,
  };
}
