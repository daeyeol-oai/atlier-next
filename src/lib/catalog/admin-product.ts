export const adminProductCategories = [
  "Seating",
  "Tables",
  "Storage",
  "Lighting",
  "Accessories",
] as const;

export type AdminProductCategory = (typeof adminProductCategories)[number];

export function adminProductCategorySlug(category: AdminProductCategory): string {
  return category === "Accessories" ? "objects" : category.toLowerCase();
}

export function adminProductCategoryFromSlug(value: string | null | undefined): AdminProductCategory {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "objects" || normalized === "accessories") return "Accessories";
  return adminProductCategories.find((category) => category.toLowerCase() === normalized) ?? "Accessories";
}
