import type { Metadata } from "next";
import { CartPageClient } from "@/components/store/cart-page-client";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";
import { getStorefrontProducts } from "@/lib/store/repository";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(normalizeStoreLocale((await params).locale), "cart");
}

export default async function CartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <CartPageClient locale={locale} products={getStorefrontProducts(locale)} />;
}
