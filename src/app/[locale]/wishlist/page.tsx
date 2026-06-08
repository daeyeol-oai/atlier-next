import type { Metadata } from "next";
import { WishlistPageClient } from "@/components/store/wishlist-page-client";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";
import { getStorefrontProducts } from "@/lib/store/repository";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(
    normalizeStoreLocale((await params).locale),
    "wishlist",
  );
}

export default async function WishlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <WishlistPageClient locale={locale} products={getStorefrontProducts(locale)} />;
}
