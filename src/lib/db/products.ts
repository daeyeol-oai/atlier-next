import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "@/lib/db/client";
import { recordAuditEvent } from "@/lib/db/admin";
import {
  linkAiGenerationJobs,
  resetLinkedAiGenerationJobs,
  reviewLinkedAiGenerationJobs,
} from "@/lib/db/ai-generation";
import {
  supportedLocales,
  type ProductImageInput,
  type ProductRecord,
  type ProductStatus,
  type ProductTranslationInput,
  type ReviewStatus,
  type SupportedLocale,
} from "@/lib/db/types";

export interface CreateProductDraftInput {
  id?: string;
  slug: string;
  sku: string;
  categorySlug?: string | null;
  priceCents: number;
  currency?: string;
  stock?: number;
  dimensions?: Record<string, string | number> | null;
  materials?: string[];
  featured?: boolean;
  aiGenerated?: boolean;
  aiPrompt?: string | null;
  aiGenerationJobIds?: string[];
  createdBy?: string | null;
  translations: Record<SupportedLocale, ProductTranslationInput>;
  images?: ProductImageInput[];
}

export interface UpdateProductDraftInput {
  slug?: string;
  sku?: string;
  categorySlug?: string | null;
  priceCents?: number;
  currency?: string;
  stock?: number;
  dimensions?: Record<string, string | number> | null;
  materials?: string[];
  featured?: boolean;
  aiGenerationJobIds?: string[];
  translations?: Partial<Record<SupportedLocale, ProductTranslationInput>>;
  images?: ProductImageInput[];
}

export function createProductDraft(
  input: CreateProductDraftInput,
  db: DatabaseSync = getDb(),
): ProductRecord {
  return withTransaction((transaction) => {
    const id = input.id ?? randomUUID();
    const now = new Date().toISOString();
    const categoryId = input.categorySlug ? getCategoryId(input.categorySlug, transaction) : null;
    transaction
      .prepare(
        `INSERT INTO products
          (id, slug, sku, category_id, status, price_cents, currency, stock,
           dimensions_json, materials_json, featured, ai_generated, ai_review_status,
           ai_prompt, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'DRAFT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.slug,
        input.sku,
        categoryId,
        input.priceCents,
        input.currency ?? "USD",
        input.stock ?? 0,
        input.dimensions ? JSON.stringify(input.dimensions) : null,
        JSON.stringify(input.materials ?? []),
        input.featured ? 1 : 0,
        input.aiGenerated ? 1 : 0,
        input.aiGenerated ? "PENDING" : "APPROVED",
        input.aiPrompt ?? null,
        input.createdBy ?? null,
        now,
        now,
      );
    replaceTranslations(id, input.translations, transaction);
    replaceImages(id, input.images ?? [], transaction);
    linkAiGenerationJobs(input.aiGenerationJobIds ?? [], id, input.createdBy, transaction);
    recordAuditEvent(
      {
        actorUserId: input.createdBy,
        action: "product.draft.created",
        entityType: "product",
        entityId: id,
        metadata: { aiGenerated: input.aiGenerated ?? false },
      },
      transaction,
    );
    return getProductById(id, "en", transaction) as ProductRecord;
  }, db);
}

export function updateProductDraft(
  id: string,
  patch: UpdateProductDraftInput,
  actorUserId?: string,
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  return withTransaction((transaction) => {
    const current = getRawProduct(id, transaction);
    if (!current || !["DRAFT", "IN_REVIEW", "PUBLISHED"].includes(current.status as string)) {
      return null;
    }
    const previousStatus = current.status as ProductStatus;
    const categoryId =
      patch.categorySlug === undefined
        ? current.category_id
        : patch.categorySlug
          ? getCategoryId(patch.categorySlug, transaction)
          : null;
    transaction
      .prepare(
        `UPDATE products SET slug = ?, sku = ?, category_id = ?, price_cents = ?, currency = ?,
           stock = ?, dimensions_json = ?, materials_json = ?, featured = ?, status = 'DRAFT',
           ai_review_status = 'PENDING', review_notes = NULL, reviewed_by = NULL,
           published_at = NULL, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        patch.slug ?? (current.slug as string),
        patch.sku ?? (current.sku as string),
        categoryId as string | null,
        patch.priceCents ?? (current.price_cents as number),
        patch.currency ?? (current.currency as string),
        patch.stock ?? (current.stock as number),
        patch.dimensions === undefined
          ? (current.dimensions_json as string | null)
          : patch.dimensions
            ? JSON.stringify(patch.dimensions)
            : null,
        patch.materials === undefined
          ? (current.materials_json as string)
          : JSON.stringify(patch.materials),
        patch.featured === undefined ? (current.featured as number) : patch.featured ? 1 : 0,
        new Date().toISOString(),
        id,
      );
    if (patch.translations) upsertTranslations(id, patch.translations, transaction);
    if (patch.images) replaceImages(id, patch.images, transaction);
    linkAiGenerationJobs(patch.aiGenerationJobIds ?? [], id, actorUserId, transaction);
    resetLinkedAiGenerationJobs(id, transaction);
    recordAuditEvent(
      {
        actorUserId,
        action: "product.draft.updated",
        entityType: "product",
        entityId: id,
        metadata: {
          previousStatus,
          approvalInvalidated: true,
          removedFromStorefront: previousStatus === "PUBLISHED",
        },
      },
      transaction,
    );
    return getProductById(id, "en", transaction);
  }, db);
}

export function submitProductForReview(
  id: string,
  actorUserId?: string,
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  const result = db.prepare(
    `UPDATE products SET status = 'IN_REVIEW', ai_review_status = 'PENDING', updated_at = ?
     WHERE id = ? AND status = 'DRAFT'`,
  ).run(new Date().toISOString(), id);
  if (!result.changes) return null;
  recordAuditEvent(
    { actorUserId, action: "product.review.submitted", entityType: "product", entityId: id },
    db,
  );
  return getProductById(id, "en", db);
}

export function reviewProduct(
  id: string,
  input: { decision: Exclude<ReviewStatus, "PENDING">; notes?: string; reviewerId: string },
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  const result = db.prepare(
    `UPDATE products SET ai_review_status = ?, review_notes = ?, reviewed_by = ?, updated_at = ?
     WHERE id = ? AND status = 'IN_REVIEW'`,
  ).run(input.decision, input.notes ?? null, input.reviewerId, new Date().toISOString(), id);
  if (!result.changes) return null;
  reviewLinkedAiGenerationJobs(id, input.decision, input.reviewerId, input.notes, db);
  recordAuditEvent(
    {
      actorUserId: input.reviewerId,
      action: `product.review.${input.decision.toLowerCase()}`,
      entityType: "product",
      entityId: id,
      metadata: { notes: input.notes },
    },
    db,
  );
  return getProductById(id, "en", db);
}

export function publishProduct(
  id: string,
  actorUserId: string,
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `UPDATE products SET status = 'PUBLISHED', published_at = ?, updated_at = ?
       WHERE id = ? AND ai_review_status = 'APPROVED' AND status = 'IN_REVIEW'`,
    )
    .run(now, now, id);
  if (!result.changes) return null;
  recordAuditEvent(
    { actorUserId, action: "product.published", entityType: "product", entityId: id },
    db,
  );
  return getProductById(id, "en", db);
}

export function archiveProduct(
  id: string,
  actorUserId: string,
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  const result = db
    .prepare(
      `UPDATE products SET status = 'ARCHIVED', ai_review_status = 'PENDING',
       review_notes = NULL, reviewed_by = NULL, updated_at = ?
       WHERE id = ? AND status != 'ARCHIVED'`,
    )
    .run(new Date().toISOString(), id);
  if (!result.changes) return null;
  recordAuditEvent(
    { actorUserId, action: "product.archived", entityType: "product", entityId: id },
    db,
  );
  return getProductById(id, "en", db);
}

export function restoreProductToDraft(
  id: string,
  actorUserId: string,
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  const result = db
    .prepare(
      `UPDATE products SET status = 'DRAFT', ai_review_status = 'PENDING',
       review_notes = NULL, reviewed_by = NULL, published_at = NULL, updated_at = ?
       WHERE id = ? AND status = 'ARCHIVED'`,
    )
    .run(new Date().toISOString(), id);
  if (!result.changes) return null;
  recordAuditEvent(
    { actorUserId, action: "product.restored_to_draft", entityType: "product", entityId: id },
    db,
  );
  return getProductById(id, "en", db);
}

export function getProductById(
  id: string,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  return queryProduct("p.id = ?", id, locale, db);
}

export function getProductBySlug(
  slug: string,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): ProductRecord | null {
  return queryProduct("p.slug = ?", slug, locale, db);
}

export function listProducts(
  options: {
    locale?: SupportedLocale;
    status?: ProductStatus;
    categorySlug?: string;
    featured?: boolean;
    query?: string;
    limit?: number;
    offset?: number;
  } = {},
  db: DatabaseSync = getDb(),
): ProductRecord[] {
  const locale = options.locale ?? "en";
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const offset = Math.max(options.offset ?? 0, 0);
  const query = `%${options.query?.trim() ?? ""}%`;
  const rows = db
    .prepare(
      `${productSelect}
       WHERE (? IS NULL OR p.status = ?)
         AND (? IS NULL OR c.slug = ?)
         AND (? IS NULL OR p.featured = ?)
         AND (? = '%%' OR COALESCE(pt.name, en.name) LIKE ? OR p.sku LIKE ?)
       ORDER BY p.featured DESC, p.created_at DESC LIMIT ? OFFSET ?`,
    )
    .all(
      locale,
      options.status ?? null,
      options.status ?? null,
      options.categorySlug ?? null,
      options.categorySlug ?? null,
      options.featured === undefined ? null : options.featured ? 1 : 0,
      options.featured === undefined ? null : options.featured ? 1 : 0,
      query,
      query,
      query,
      limit,
      offset,
    );
  return rows.map((row) => mapProduct(row, locale, db));
}

function queryProduct(
  condition: string,
  value: string,
  locale: SupportedLocale,
  db: DatabaseSync,
): ProductRecord | null {
  const row = db.prepare(`${productSelect} WHERE ${condition} LIMIT 1`).get(locale, value);
  return row ? mapProduct(row, locale, db) : null;
}

const productSelect = `
  SELECT p.*, c.slug AS category_slug,
         COALESCE(pt.name, en.name, '') AS localized_name,
         COALESCE(pt.short_description, en.short_description) AS localized_short_description,
         COALESCE(pt.description, en.description, '') AS localized_description,
         COALESCE(pt.story, en.story) AS localized_story,
         COALESCE(pt.image_alt, en.image_alt) AS localized_image_alt,
         COALESCE(pt.material_json, en.material_json, p.materials_json) AS localized_materials_json,
         COALESCE(pt.finish, en.finish) AS localized_finish,
         COALESCE(pt.dimensions, en.dimensions) AS localized_dimensions,
         COALESCE(pt.lead_time, en.lead_time) AS localized_lead_time,
         COALESCE(pt.care, en.care) AS localized_care,
         COALESCE(pt.seo_title, en.seo_title) AS localized_seo_title,
         COALESCE(pt.seo_description, en.seo_description) AS localized_seo_description
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN product_translations pt ON pt.product_id = p.id AND pt.locale = ?
  LEFT JOIN product_translations en ON en.product_id = p.id AND en.locale = 'en'
`;

function mapProduct(
  row: Record<string, unknown>,
  locale: SupportedLocale,
  db: DatabaseSync,
): ProductRecord {
  const images = db
    .prepare("SELECT * FROM product_images WHERE product_id = ? ORDER BY position ASC")
    .all(row.id as string)
    .map((image) => ({
      id: image.id as string,
      url: image.url as string,
      alt:
        ((image[`alt_${locale}`] as string | null) ?? (image.alt_en as string | null)) ||
        (row.localized_name as string),
      width: (image.width as number | null) ?? null,
      height: (image.height as number | null) ?? null,
    }));
  return {
    id: row.id as string,
    slug: row.slug as string,
    sku: row.sku as string,
    categorySlug: (row.category_slug as string | null) ?? null,
    status: row.status as ProductStatus,
    priceCents: row.price_cents as number,
    currency: row.currency as string,
    stock: row.stock as number,
    dimensions: parseJson(row.dimensions_json as string | null, null),
    materials: parseJson(row.localized_materials_json as string, []),
    featured: Boolean(row.featured),
    aiGenerated: Boolean(row.ai_generated),
    reviewStatus: row.ai_review_status as ReviewStatus,
    name: row.localized_name as string,
    shortDescription: (row.localized_short_description as string | null) ?? null,
    description: row.localized_description as string,
    story: (row.localized_story as string | null) ?? null,
    imageAlt: (row.localized_image_alt as string | null) ?? null,
    finish: (row.localized_finish as string | null) ?? null,
    localizedDimensions: (row.localized_dimensions as string | null) ?? null,
    leadTime: (row.localized_lead_time as string | null) ?? null,
    care: (row.localized_care as string | null) ?? null,
    seoTitle: (row.localized_seo_title as string | null) ?? null,
    seoDescription: (row.localized_seo_description as string | null) ?? null,
    images,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function getRawProduct(id: string, db: DatabaseSync) {
  return db.prepare("SELECT * FROM products WHERE id = ?").get(id);
}

function getCategoryId(slug: string, db: DatabaseSync): string {
  const row = db.prepare("SELECT id FROM categories WHERE slug = ?").get(slug) as
    | { id: string }
    | undefined;
  if (!row) throw new Error(`Unknown category: ${slug}`);
  return row.id;
}

function replaceTranslations(
  productId: string,
  translations: Record<SupportedLocale, ProductTranslationInput>,
  db: DatabaseSync,
) {
  db.prepare("DELETE FROM product_translations WHERE product_id = ?").run(productId);
  upsertTranslations(productId, translations, db);
}

function upsertTranslations(
  productId: string,
  translations: Partial<Record<SupportedLocale, ProductTranslationInput>>,
  db: DatabaseSync,
) {
  const statement = db.prepare(
    `INSERT INTO product_translations
      (product_id, locale, name, short_description, description, story, image_alt,
       material_json, finish, dimensions, lead_time, care, seo_title, seo_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(product_id, locale) DO UPDATE SET
       name = excluded.name, short_description = excluded.short_description,
       description = excluded.description, story = excluded.story,
       image_alt = excluded.image_alt, material_json = excluded.material_json,
       finish = excluded.finish, dimensions = excluded.dimensions,
       lead_time = excluded.lead_time, care = excluded.care,
       seo_title = excluded.seo_title, seo_description = excluded.seo_description`,
  );
  for (const locale of supportedLocales) {
    const translation = translations[locale];
    if (!translation) continue;
    statement.run(
      productId,
      locale,
      translation.name,
      translation.shortDescription ?? null,
      translation.description,
      translation.story ?? null,
      translation.imageAlt ?? null,
      translation.material ? JSON.stringify(translation.material) : null,
      translation.finish ?? null,
      translation.dimensions ?? null,
      translation.leadTime ?? null,
      translation.care ?? null,
      translation.seoTitle ?? null,
      translation.seoDescription ?? null,
    );
  }
}

function replaceImages(productId: string, images: ProductImageInput[], db: DatabaseSync) {
  db.prepare("DELETE FROM product_images WHERE product_id = ?").run(productId);
  const statement = db.prepare(
    `INSERT INTO product_images
      (id, product_id, url, alt_en, alt_ko, alt_zh, position, width, height)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  images.forEach((image, index) => {
    statement.run(
      randomUUID(),
      productId,
      image.url,
      image.alt?.en ?? null,
      image.alt?.ko ?? null,
      image.alt?.zh ?? null,
      index,
      image.width ?? null,
      image.height ?? null,
    );
  });
}

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
