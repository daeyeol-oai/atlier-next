import type { Metadata } from "next";
import { CartPageClient } from "@/components/store/cart-page-client";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorefrontProducts } from "@/lib/store/repository";

export const metadata: Metadata = { title: "Cart" };
export const dynamic = "force-dynamic";

export default async function CartPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <CartPageClient locale={locale} products={getStorefrontProducts(locale)} />;
}
