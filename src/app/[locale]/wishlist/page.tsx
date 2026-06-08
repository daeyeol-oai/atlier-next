import type { Metadata } from "next";
import { WishlistPageClient } from "@/components/store/wishlist-page-client";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorefrontProducts } from "@/lib/store/repository";

export const metadata: Metadata = { title: "Saved objects" };
export const dynamic = "force-dynamic";

export default async function WishlistPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <WishlistPageClient locale={locale} products={getStorefrontProducts(locale)} />;
}
