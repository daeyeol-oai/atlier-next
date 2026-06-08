import { describe, expect, it } from "vitest";

import { catalog, getProductBySlug } from "@/lib/store/catalog";
import { storeCopy } from "@/lib/store/copy";
import {
  formatPrice,
  normalizeStoreLocale,
  storePath,
} from "@/lib/store/locale";
import { STORE_LOCALES } from "@/lib/store/types";

describe("store locale contract", () => {
  it("keeps English as the fallback locale", () => {
    expect(STORE_LOCALES).toEqual(["en", "ko", "zh"]);
    expect(normalizeStoreLocale()).toBe("en");
    expect(normalizeStoreLocale("fr")).toBe("en");
    expect(normalizeStoreLocale("ko")).toBe("ko");
  });

  it("builds locale-prefixed routes without duplicate slashes", () => {
    expect(storePath("en")).toBe("/en");
    expect(storePath("ko", "shop")).toBe("/ko/shop");
    expect(storePath("zh", "/product/hida-cord-chair")).toBe(
      "/zh/product/hida-cord-chair",
    );
  });

  it("formats USD using each locale rather than hard-coded display text", () => {
    for (const locale of STORE_LOCALES) {
      const formatted = formatPrice(67_000, locale);
      expect(formatted).toContain("670");
      expect(formatted).not.toContain("67000");
    }
  });
});

describe("store copy parity", () => {
  it("keeps the same non-empty keys in English, Korean, and Chinese", () => {
    const englishKeys = Object.keys(storeCopy.en).sort();

    for (const locale of STORE_LOCALES) {
      expect(Object.keys(storeCopy[locale]).sort()).toEqual(englishKeys);
      for (const value of Object.values(storeCopy[locale])) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("does not encode forced breaks into editorial titles", () => {
    const titleKeys = [
      "heroTitle",
      "featureTitle",
      "shopTitle",
      "wishlistTitle",
      "orderSuccessTitle",
      "accountTitle",
    ] as const;

    for (const locale of STORE_LOCALES) {
      for (const key of titleKeys) {
        expect(storeCopy[locale][key]).not.toMatch(/\n|<br\s*\/?\s*>/i);
      }
    }
  });
});

describe("localized catalog", () => {
  it("contains complete copy for every supported locale", () => {
    for (const product of catalog) {
      for (const locale of STORE_LOCALES) {
        expect(product.translations[locale]).toMatchObject({
          name: expect.any(String),
          subtitle: expect.any(String),
          description: expect.any(String),
          story: expect.any(String),
        });
        for (const value of Object.values(product.translations[locale])) {
          if (Array.isArray(value)) {
            expect(value.length).toBeGreaterThan(0);
            value.forEach((item) => expect(item.trim().length).toBeGreaterThan(0));
          } else {
            expect(value.trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("returns the selected locale without leaking the translation map", () => {
    const product = getProductBySlug("hida-cord-chair", "zh");

    expect(product).toMatchObject({
      name: "飞驒纸绳椅",
      priceCents: 67_000,
    });
    expect(product).not.toHaveProperty("translations");
  });
});
