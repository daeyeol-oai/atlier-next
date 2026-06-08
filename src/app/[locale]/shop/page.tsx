import type { Metadata } from "next";
import { ShopGrid } from "@/components/store/shop-grid";
import { storeCopy } from "@/lib/store/copy";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";
import { getStorefrontProducts } from "@/lib/store/repository";
import type { ProductCategory } from "@/lib/store/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(normalizeStoreLocale((await params).locale), "shop");
}

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string; query?: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  const copy = storeCopy[locale];
  const products = getStorefrontProducts(locale);
  const resolvedSearchParams = await searchParams;
  const candidate = resolvedSearchParams.category;
  const categories = ["all", "seating", "tables", "storage", "lighting", "objects"];
  const initialCategory = categories.includes(candidate ?? "")
    ? (candidate as ProductCategory | "all")
    : "all";

  return (
    <main className="qm-inner-page">
      <header className="qm-shop-intro">
        <p className="qm-kicker">{copy.shopKicker}</p>
        <h1>{copy.shopTitle}</h1>
        <p>{copy.shopBody}</p>
      </header>
      <ShopGrid
        initialCategory={initialCategory}
        initialQuery={resolvedSearchParams.query ?? ""}
        locale={locale}
        products={products}
      />
    </main>
  );
}
