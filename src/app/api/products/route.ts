import { NextResponse } from "next/server";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorefrontProducts } from "@/lib/store/repository";
import type { ProductCategory } from "@/lib/store/types";

const categories = new Set(["all", "seating", "tables", "storage", "lighting"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = normalizeStoreLocale(url.searchParams.get("locale"));
  const categoryValue = url.searchParams.get("category") ?? "all";
  const category = categories.has(categoryValue)
    ? (categoryValue as ProductCategory | "all")
    : "all";
  const products = getStorefrontProducts(locale, {
    category,
    query: url.searchParams.get("query") ?? undefined,
  });

  return NextResponse.json({ products, locale });
}
