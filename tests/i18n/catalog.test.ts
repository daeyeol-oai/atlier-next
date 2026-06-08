import { describe, expect, it } from "vitest";

import {
  catalogProducts,
  defaultLocale,
  formatPrice,
  getLocalizedProduct,
  getProductById,
  getProductBySlug,
  getProducts,
  locales,
  normalizeLocale,
} from "@/lib/catalog";

describe("localized premium catalog", () => {
  it("ships twelve uniquely addressable records with complete localized content", () => {
    expect(catalogProducts).toHaveLength(12);
    expect(new Set(catalogProducts.map((product) => product.id)).size).toBe(12);
    expect(new Set(catalogProducts.map((product) => product.slug)).size).toBe(12);
    expect(new Set(catalogProducts.map((product) => product.sku)).size).toBe(12);

    for (const product of catalogProducts) {
      for (const locale of locales) {
        const copy = product.translations[locale];
        expect(copy.name.trim()).toBeTruthy();
        expect(copy.description.trim()).toBeTruthy();
        expect(copy.imageAlt.trim()).toBeTruthy();
        expect(copy.material.length).toBeGreaterThan(0);
      }
    }
  });

  it("normalizes browser-style locale tags and falls back to English", () => {
    expect(defaultLocale).toBe("en");
    expect(normalizeLocale("en_US")).toBe("en");
    expect(normalizeLocale("ko_KR")).toBe("ko");
    expect(normalizeLocale("zh_CN")).toBe("zh");
    expect(normalizeLocale("ja-JP")).toBe("en");
  });

  it("localizes records by slug and ID without exposing the translation map", () => {
    const bySlug = getProductBySlug("hida-cord-chair", "zh-CN");
    const byId = getProductById("prd_hida_chair", "ko-KR");

    expect(bySlug).toMatchObject({
      id: "prd_hida_chair",
      locale: "zh",
      name: "飞驒纸绳椅",
    });
    expect(byId).toMatchObject({
      slug: "hida-cord-chair",
      locale: "ko",
      name: "히다 코드 체어",
    });
    expect(bySlug).not.toHaveProperty("translations");
    expect(
      getLocalizedProduct(catalogProducts[0], "unsupported").locale,
    ).toBe("en");
  });

  it("supports localized search, filters, sorting, and USD formatting", () => {
    const oakSeating = getProducts("en", {
      category: "seating",
      query: "oak",
      inStock: true,
      sort: "price-asc",
    });

    expect(oakSeating.length).toBeGreaterThan(0);
    expect(oakSeating.every((product) => product.category === "seating")).toBe(
      true,
    );
    expect(oakSeating.map((product) => product.priceCents)).toEqual(
      [...oakSeating]
        .map((product) => product.priceCents)
        .sort((a, b) => a - b),
    );
    expect(formatPrice(67_000, "en")).toBe("$670");
    expect(formatPrice(67_000, "ko")).toContain("670");
    expect(formatPrice(67_000, "zh")).toContain("670");
  });
});
