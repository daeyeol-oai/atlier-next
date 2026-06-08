import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createDatabase } from "@/lib/db/client";
import { seedReferenceData } from "@/lib/db/seed";
import {
  createUser,
  getUserByEmail,
  updateUserRole,
} from "@/lib/db/users";

describe("password credentials", () => {
  it("stores a salted scrypt hash and verifies only the matching password", () => {
    const first = hashPassword("GalleryPass!2026");
    const second = hashPassword("GalleryPass!2026");

    expect(first).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(second).not.toBe(first);
    expect(verifyPassword("GalleryPass!2026", first)).toBe(true);
    expect(verifyPassword("wrong-password", first)).toBe(false);
    expect(verifyPassword("GalleryPass!2026", "not-a-password-hash")).toBe(
      false,
    );
  });
});

describe("SQLite user and reference data", () => {
  let db: DatabaseSync;

  beforeAll(() => {
    db = createDatabase(":memory:");
  });

  afterAll(() => {
    db.close();
  });

  it("applies migrations with foreign keys and seeds localized catalog data", () => {
    const migrationCount = db
      .prepare("SELECT COUNT(*) AS count FROM schema_migrations")
      .get() as { count: number };
    const foreignKeys = db.prepare("PRAGMA foreign_keys").get() as {
      foreign_keys: number;
    };
    const categoryTranslations = db
      .prepare("SELECT COUNT(*) AS count FROM category_translations")
      .get() as { count: number };
    const productTranslations = db
      .prepare("SELECT COUNT(*) AS count FROM product_translations")
      .get() as { count: number };
    const products = db.prepare("SELECT COUNT(*) AS count FROM products").get() as {
      count: number;
    };
    const hida = db
      .prepare(
        `SELECT p.sku, p.dimensions_json, pt.story, pt.image_alt,
                pt.material_json, pt.care
         FROM products p
         JOIN product_translations pt ON pt.product_id = p.id AND pt.locale = 'en'
         WHERE p.id = 'prd_hida_chair'`,
      )
      .get() as {
      sku: string;
      dimensions_json: string;
      story: string;
      image_alt: string;
      material_json: string;
      care: string;
    };

    expect(migrationCount.count).toBeGreaterThan(0);
    expect(foreignKeys.foreign_keys).toBe(1);
    expect(categoryTranslations.count).toBe(15);
    expect(products.count).toBe(12);
    expect(productTranslations.count).toBe(36);
    expect(hida.sku).toBe("ATL-CHR-HIDA-OAK-NAT");
    expect(JSON.parse(hida.dimensions_json)).toMatchObject({
      widthCm: 56,
      depthCm: 53,
      heightCm: 76,
    });
    expect(hida.story.trim()).toBeTruthy();
    expect(hida.image_alt.trim()).toBeTruthy();
    expect(JSON.parse(hida.material_json)).toEqual(
      expect.arrayContaining(["Solid oak", "Natural paper cord"]),
    );
    expect(hida.care.trim()).toBeTruthy();
  });

  it("normalizes unique email identities and keeps password hashes out of sessions", () => {
    const passwordHash = hashPassword("CustomerPass!2026");
    const user = createUser(
      {
        email: "  COLLECTOR@Example.COM ",
        name: "  Avery Stone  ",
        passwordHash,
        locale: "ko",
      },
      db,
    );

    expect(user).toMatchObject({
      email: "collector@example.com",
      name: "Avery Stone",
      role: "CUSTOMER",
      locale: "ko",
    });
    expect(user).not.toHaveProperty("passwordHash");
    expect(getUserByEmail("Collector@Example.com", db)?.passwordHash).toBe(
      passwordHash,
    );
    expect(() =>
      createUser(
        {
          email: "collector@example.com",
          name: "Duplicate",
          passwordHash,
        },
        db,
      ),
    ).toThrow();
  });

  it("persists role changes for RBAC decisions", () => {
    const user = createUser(
      {
        email: "studio@example.com",
        name: "Studio Editor",
        passwordHash: hashPassword("StudioPass!2026"),
      },
      db,
    );

    expect(updateUserRole(user.id, "ADMIN", db)).toMatchObject({
      id: user.id,
      role: "ADMIN",
    });
  });

  it("does not overwrite administrator-owned catalog edits on a seed version change", () => {
    db.prepare("UPDATE products SET price_cents = ?, stock = ? WHERE id = ?").run(
      777_700,
      3,
      "prd_hida_chair",
    );
    db.prepare(
      "UPDATE product_translations SET name = ? WHERE product_id = ? AND locale = 'en'",
    ).run("Administrator Curated Chair", "prd_hida_chair");
    db.prepare("UPDATE product_images SET url = ? WHERE product_id = ? AND position = 0").run(
      "/images/admin-curated-chair.png",
      "prd_hida_chair",
    );
    db.prepare(
      "UPDATE app_metadata SET value = 'older-catalog-version' WHERE key = 'catalog_seed_version'",
    ).run();

    seedReferenceData(db);

    const product = db
      .prepare(
        `SELECT p.price_cents, p.stock, pt.name,
                (SELECT url FROM product_images WHERE product_id = p.id AND position = 0) AS image_url
         FROM products p
         JOIN product_translations pt ON pt.product_id = p.id AND pt.locale = 'en'
         WHERE p.id = ?`,
      )
      .get("prd_hida_chair") as {
      price_cents: number;
      stock: number;
      name: string;
      image_url: string;
    };

    expect(product).toEqual({
      price_cents: 777_700,
      stock: 3,
      name: "Administrator Curated Chair",
      image_url: "/images/admin-curated-chair.png",
    });
  });
});
