import { catalogProducts } from "./data";
import { normalizeLocale } from "./locale";
import {
  defaultLocale,
  type CatalogFilterOption,
  type CatalogProduct,
  type CatalogQuery,
  type Locale,
  type LocalizedProduct,
  type ProductCategory,
} from "./types";

export * from "./data";
export * from "./locale";
export * from "./messages";
export * from "./types";

const categoryNames: Record<Locale, Record<ProductCategory, string>> = {
  en: {
    seating: "Seating",
    tables: "Tables",
    storage: "Storage",
    lighting: "Lighting",
    objects: "Objects",
  },
  ko: {
    seating: "의자와 소파",
    tables: "테이블",
    storage: "수납가구",
    lighting: "조명",
    objects: "오브제",
  },
  zh: {
    seating: "座椅与沙发",
    tables: "桌几",
    storage: "收纳家具",
    lighting: "灯具",
    objects: "家居饰品",
  },
};

export function getCategoryLabel(
  category: ProductCategory,
  locale?: string | null,
): string {
  return categoryNames[normalizeLocale(locale)][category];
}

export function getLocalizedProduct(
  product: CatalogProduct,
  locale?: string | null,
): LocalizedProduct {
  const normalizedLocale = normalizeLocale(locale);
  const translation =
    product.translations[normalizedLocale] ?? product.translations[defaultLocale];
  const { translations, ...base } = product;
  void translations;

  return {
    ...base,
    ...translation,
    locale: normalizedLocale,
    categoryLabel: getCategoryLabel(product.category, normalizedLocale),
    price: product.priceCents / 100,
  };
}

export const localizeProduct = getLocalizedProduct;

function normalizeSearchText(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase();
}

export function getProducts(
  locale?: string | null,
  options: CatalogQuery = {},
): LocalizedProduct[] {
  const normalizedLocale = normalizeLocale(locale);
  const query = options.query ? normalizeSearchText(options.query) : "";

  const products = catalogProducts
    .filter((product) => {
      if (
        options.category &&
        options.category !== "all" &&
        product.category !== options.category
      ) {
        return false;
      }
      if (options.featured !== undefined && product.featured !== options.featured) {
        return false;
      }
      if (options.inStock && product.stock <= 0) return false;
      if (options.status && product.status !== options.status) return false;
      return true;
    })
    .map((product) => getLocalizedProduct(product, normalizedLocale))
    .filter((product) => {
      if (!query) return true;
      return normalizeSearchText(
        [
          product.name,
          product.subtitle,
          product.description,
          product.categoryLabel,
          product.material.join(" "),
          product.sku,
        ].join(" "),
      ).includes(query);
    });

  if (options.sort === "price-asc") {
    return products.sort((a, b) => a.priceCents - b.priceCents);
  }
  if (options.sort === "price-desc") {
    return products.sort((a, b) => b.priceCents - a.priceCents);
  }
  if (options.sort === "newest") {
    return products.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  return products.sort(
    (a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name),
  );
}

export function getProductRecordById(id: string): CatalogProduct | null {
  return catalogProducts.find((product) => product.id === id) ?? null;
}

export function getProductRecordBySlug(slug: string): CatalogProduct | null {
  return catalogProducts.find((product) => product.slug === slug) ?? null;
}

export function getProductById(
  id: string,
  locale?: string | null,
): LocalizedProduct | null {
  const product = getProductRecordById(id);
  return product ? getLocalizedProduct(product, locale) : null;
}

export function getProductBySlug(
  slug: string,
  locale?: string | null,
): LocalizedProduct | null {
  const product = getProductRecordBySlug(slug);
  return product ? getLocalizedProduct(product, locale) : null;
}

export function getCatalogFilters(
  locale?: string | null,
): { categories: CatalogFilterOption[]; materials: CatalogFilterOption[] } {
  const normalizedLocale = normalizeLocale(locale);
  const categories = (["seating", "tables", "storage", "lighting", "objects"] as const).map(
    (category) => ({
      value: category,
      label: categoryNames[normalizedLocale][category],
      count: catalogProducts.filter((product) => product.category === category).length,
    }),
  );

  const localizedProducts = catalogProducts.map((product) =>
    getLocalizedProduct(product, normalizedLocale),
  );
  const materialCounts = new Map<string, { label: string; count: number }>();
  localizedProducts.forEach((product) => {
    product.materialIds.forEach((materialId, index) => {
      const current = materialCounts.get(materialId);
      materialCounts.set(materialId, {
        label: product.material[index] ?? materialId,
        count: (current?.count ?? 0) + 1,
      });
    });
  });

  const materials = [...materialCounts.entries()]
    .map(([value, item]) => ({ value, ...item }))
    .sort((a, b) => a.label.localeCompare(b.label, normalizedLocale));

  return { categories, materials };
}

const numberLocales: Record<Locale, string> = {
  en: "en-US",
  ko: "ko-KR",
  zh: "zh-CN",
};

export function formatPrice(
  priceCents: number,
  locale?: string | null,
  options?: { currencyDisplay?: "symbol" | "code" | "name" },
): string {
  const normalizedLocale = normalizeLocale(locale);
  return new Intl.NumberFormat(numberLocales[normalizedLocale], {
    style: "currency",
    currency: "USD",
    currencyDisplay: options?.currencyDisplay ?? "symbol",
    maximumFractionDigits: 0,
  }).format(priceCents / 100);
}
