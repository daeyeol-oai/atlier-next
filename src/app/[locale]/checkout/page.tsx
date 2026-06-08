import type { Metadata } from "next";
import { CheckoutPageClient } from "@/components/store/checkout-page-client";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorefrontProducts } from "@/lib/store/repository";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <CheckoutPageClient locale={locale} products={getStorefrontProducts(locale)} />;
}
