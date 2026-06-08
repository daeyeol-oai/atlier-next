export const locales = ["en", "ko", "zh"] as const;

export type Locale = (typeof locales)[number];
export type StoreLocale = Locale;

export const defaultLocale: Locale = "en";

export type ProductCategory =
  | "seating"
  | "tables"
  | "storage"
  | "lighting"
  | "objects";

export type ProductStatus = "draft" | "review" | "published" | "archived";

export type ProductDimensions = {
  widthCm: number;
  depthCm: number;
  heightCm: number;
};

export type ProductTranslation = {
  name: string;
  subtitle: string;
  description: string;
  story: string;
  imageAlt: string;
  material: string[];
  dimensions: string;
  leadTime: string;
  care: string;
  seoTitle: string;
  seoDescription: string;
};

export type CatalogProduct = {
  id: string;
  slug: string;
  sku: string;
  category: ProductCategory;
  materialIds: string[];
  material: string[];
  priceCents: number;
  currency: "USD";
  image: string;
  gallery: string[];
  imageAlt: string;
  dimensions: string;
  dimensionsSpec: ProductDimensions;
  leadTime: string;
  stock: number;
  status: ProductStatus;
  featured: boolean;
  newArrival: boolean;
  updatedAt: string;
  translations: Record<Locale, ProductTranslation>;
};

export type Product = CatalogProduct;

export type LocalizedProduct = Omit<
  CatalogProduct,
  "translations" | "material" | "imageAlt" | "dimensions" | "leadTime"
> &
  ProductTranslation & {
    locale: Locale;
    categoryLabel: string;
    price: number;
  };

export type CatalogQuery = {
  category?: ProductCategory | "all";
  query?: string;
  featured?: boolean;
  inStock?: boolean;
  status?: ProductStatus;
  sort?: "featured" | "price-asc" | "price-desc" | "newest";
};

export type CatalogFilterOption = {
  value: string;
  label: string;
  count: number;
};

export type MessageValue = string | number | boolean | null | MessageTree;

export type MessageTree = {
  [key: string]: MessageValue;
};
