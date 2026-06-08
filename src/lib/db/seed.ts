import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "@/lib/auth/password";
import { catalogProducts, type ProductStatus as CatalogProductStatus } from "@/lib/catalog";

const CATALOG_SEED_VERSION = "catalog-12-2026-06-07T14:00:00.000Z";

const categories = [
  { slug: "seating", en: "Seating", ko: "의자", zh: "座椅" },
  { slug: "tables", en: "Tables", ko: "테이블", zh: "桌几" },
  { slug: "storage", en: "Storage", ko: "수납", zh: "收纳" },
  { slug: "lighting", en: "Lighting", ko: "조명", zh: "灯具" },
  { slug: "objects", en: "Objects", ko: "오브제", zh: "家居饰品" },
] as const;

export function seedReferenceData(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const insertCategory = db.prepare(
    "INSERT OR IGNORE INTO categories (id, slug, sort_order, created_at) VALUES (?, ?, ?, ?)",
  );
  const findCategory = db.prepare("SELECT id FROM categories WHERE slug = ?");
  const insertTranslation = db.prepare(
    "INSERT OR IGNORE INTO category_translations (category_id, locale, name) VALUES (?, ?, ?)",
  );

  categories.forEach((category, index) => {
    insertCategory.run(randomUUID(), category.slug, index, now);
    const row = findCategory.get(category.slug) as { id: string } | undefined;
    if (!row) return;
    insertTranslation.run(row.id, "en", category.en);
    insertTranslation.run(row.id, "ko", category.ko);
    insertTranslation.run(row.id, "zh", category.zh);
  });

  seedCatalog(db, now);
  seedAdminFromEnvironment(db, now);
}

function seedCatalog(db: DatabaseSync, now: string): void {
  const seedState = db
    .prepare("SELECT value FROM app_metadata WHERE key = 'catalog_seed_version'")
    .get() as { value: string } | undefined;
  if (seedState?.value === CATALOG_SEED_VERSION) return;

  const findCategory = db.prepare("SELECT id FROM categories WHERE slug = ?");
  const insertProduct = db.prepare(
    `INSERT INTO products
      (id, slug, sku, category_id, status, price_cents, currency, stock,
       dimensions_json, materials_json, featured, ai_generated, ai_review_status,
       published_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`,
  );
  const insertProductTranslation = db.prepare(
    `INSERT INTO product_translations
      (product_id, locale, name, short_description, description, story, image_alt,
       material_json, dimensions, lead_time, care, seo_title, seo_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(product_id, locale) DO NOTHING`,
  );
  const insertImage = db.prepare(
    `INSERT INTO product_images
      (id, product_id, url, alt_en, alt_ko, alt_zh, position)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const writeSeedState = db.prepare(
    `INSERT INTO app_metadata (key, value, updated_at)
     VALUES ('catalog_seed_version', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  );

  db.exec("BEGIN IMMEDIATE;");
  try {
    for (const product of catalogProducts) {
      const category = findCategory.get(product.category) as { id: string } | undefined;
      const status = mapCatalogStatus(product.status);
      const reviewStatus = status === "PUBLISHED" || status === "ARCHIVED" ? "APPROVED" : "PENDING";
      const inserted = insertProduct.run(
        product.id,
        product.slug,
        product.sku,
        category?.id ?? null,
        status,
        product.priceCents,
        product.currency,
        product.stock,
        JSON.stringify({
          ...product.dimensionsSpec,
          display: product.dimensions,
          leadTime: product.leadTime,
          materialIds: product.materialIds,
          newArrival: product.newArrival,
        }),
        JSON.stringify(product.material),
        product.featured ? 1 : 0,
        reviewStatus,
        status === "PUBLISHED" ? product.updatedAt : null,
        product.updatedAt,
        product.updatedAt,
      );
      if (!inserted.changes) continue;

      for (const locale of ["en", "ko", "zh"] as const) {
        const translation = product.translations[locale];
        insertProductTranslation.run(
          product.id,
          locale,
          translation.name,
          translation.subtitle,
          translation.description,
          translation.story,
          translation.imageAlt,
          JSON.stringify(translation.material),
          translation.dimensions,
          translation.leadTime,
          translation.care,
          translation.seoTitle,
          translation.seoDescription,
        );
      }

      product.gallery.forEach((url, position) => {
        insertImage.run(
          `${product.id}_image_${position}`,
          product.id,
          url,
          product.translations.en.imageAlt,
          product.translations.ko.imageAlt,
          product.translations.zh.imageAlt,
          position,
        );
      });
    }

    writeSeedState.run(CATALOG_SEED_VERSION, now);
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    throw error;
  }
}

function mapCatalogStatus(status: CatalogProductStatus) {
  return {
    draft: "DRAFT",
    review: "IN_REVIEW",
    published: "PUBLISHED",
    archived: "ARCHIVED",
  }[status];
}

function seedAdminFromEnvironment(db: DatabaseSync, now: string): void {
  const isDevelopment = process.env.NODE_ENV !== "production";
  const email =
    process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ||
    process.env.ATLIER_ADMIN_EMAIL?.trim().toLowerCase() ||
    (isDevelopment ? "admin@atlier.local" : undefined);
  const password =
    process.env.SEED_ADMIN_PASSWORD ||
    process.env.ATLIER_ADMIN_PASSWORD ||
    (isDevelopment ? "AtlierDemo!2026" : undefined);
  if (!email || !password || password.length < 10) return;
  if (process.env.NODE_ENV === "production" && password === "change-me-before-production") {
    throw new Error("SEED_ADMIN_PASSWORD must be changed before production startup.");
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) return;

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, role, locale, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'ADMIN', 'en', ?, ?)`,
  ).run(
    randomUUID(),
    email,
    process.env.SEED_ADMIN_NAME?.trim() || process.env.ATLIER_ADMIN_NAME?.trim() || "Atlier Admin",
    hashPassword(password),
    now,
    now,
  );
}
