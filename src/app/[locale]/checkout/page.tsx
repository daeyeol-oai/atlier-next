import type { Metadata } from "next";
import { CheckoutPageClient } from "@/components/store/checkout-page-client";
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
    "checkout",
  );
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <CheckoutPageClient locale={locale} products={getStorefrontProducts(locale)} />;
}
