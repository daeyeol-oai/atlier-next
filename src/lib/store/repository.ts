import "server-only";

import {
  getProductById as getDbProductById,
  getProductBySlug as getDbProductBySlug,
  listProducts,
} from "@/lib/db/products";
import type { ProductRecord } from "@/lib/db/types";
import { getProductById, getProductBySlug, getProducts } from "./catalog";
import type {
  LocalizedProduct,
  ProductCategory,
  StoreLocale,
} from "./types";

const categories = new Set<ProductCategory>([
  "seating",
  "tables",
  "storage",
  "lighting",
  "objects",
]);

const categoryLabels: Record<StoreLocale, Record<ProductCategory, string>> = {
  en: { seating: "Seating", tables: "Tables", storage: "Storage", lighting: "Lighting", objects: "Objects" },
  ko: { seating: "의자와 소파", tables: "테이블", storage: "수납가구", lighting: "조명", objects: "오브제" },
  zh: { seating: "座椅与沙发", tables: "桌几", storage: "收纳家具", lighting: "灯具", objects: "家居饰品" },
};

function toStoreProduct(
  record: ProductRecord,
  locale: StoreLocale,
): LocalizedProduct {
  const fallback = getProductById(record.id, locale);
  const paragraphs = record.description
    .split(/\n\s*\n/)
    .map((value) => value.trim())
    .filter(Boolean);
  const dimensions = record.dimensions ?? {};
  const category = categories.has(record.categorySlug as ProductCategory)
    ? (record.categorySlug as ProductCategory)
    : "objects";
  const image = record.images[0]?.url || fallback?.image || "/images/quiet-monograph-sideboard.png";
  const imageAlt = record.images[0]?.alt || record.name;
  const material = record.materials.length ? record.materials : fallback?.material || [];
  const displayDimensions =
    record.localizedDimensions ||
    (typeof dimensions.display === "string"
      ? dimensions.display
      : fallback?.dimensions || "Made to order");
  const leadTime =
    record.leadTime ||
    (typeof dimensions.leadTime === "string"
      ? dimensions.leadTime
      : fallback?.leadTime || "6–8 weeks");

  return {
    id: record.id,
    slug: record.slug,
    sku: record.sku,
    category,
    categoryLabel: categoryLabels[locale][category],
    material,
    materialIds: fallback?.materialIds ?? material.map(toMaterialId),
    priceCents: record.priceCents,
    price: record.priceCents / 100,
    currency: "USD",
    image,
    gallery: record.images.length ? record.images.map((item) => item.url) : [image],
    imageAlt,
    dimensions: displayDimensions,
    dimensionsSpec: fallback?.dimensionsSpec ?? { widthCm: 0, depthCm: 0, heightCm: 0 },
    leadTime,
    stock: record.stock,
    status: record.status.toLowerCase() as LocalizedProduct["status"],
    featured: record.featured,
    newArrival: fallback?.newArrival ?? false,
    updatedAt: record.updatedAt,
    locale,
    name: record.name,
    subtitle:
      record.shortDescription ||
      fallback?.subtitle ||
      record.materials.join(" · "),
    description: paragraphs[0] || fallback?.description || record.name,
    story: record.story || paragraphs.slice(1).join("\n\n") || fallback?.story || paragraphs[0] || record.name,
    care: record.care || fallback?.care || "Dust with a dry, soft cloth and avoid prolonged direct sunlight.",
    seoTitle: record.seoTitle || fallback?.seoTitle || `${record.name} | ATLIER`,
    seoDescription: record.seoDescription || fallback?.seoDescription || paragraphs[0] || record.name,
  };
}

function toMaterialId(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getStorefrontProducts(
  locale: StoreLocale,
  options?: {
    category?: ProductCategory | "all";
    query?: string;
  },
): LocalizedProduct[] {
  try {
    const records = listProducts({
      locale,
      status: "PUBLISHED",
      categorySlug:
        options?.category && options.category !== "all"
          ? options.category
          : undefined,
      query: options?.query,
      limit: 200,
    });
    return records.map((record) => toStoreProduct(record, locale));
  } catch {
    return getProducts(locale, options);
  }
}

export function getStorefrontProductBySlug(
  slug: string,
  locale: StoreLocale,
): LocalizedProduct | null {
  try {
    const record = getDbProductBySlug(slug, locale);
    if (record) {
      return record.status === "PUBLISHED" ? toStoreProduct(record, locale) : null;
    }
    return getProductBySlug(slug, locale);
  } catch {
    return getProductBySlug(slug, locale);
  }
}

export function getStorefrontProductById(
  id: string,
  locale: StoreLocale,
): LocalizedProduct | null {
  try {
    const record = getDbProductById(id, locale);
    if (record) {
      return record.status === "PUBLISHED" ? toStoreProduct(record, locale) : null;
    }
    return getProductById(id, locale);
  } catch {
    return getProductById(id, locale);
  }
}
