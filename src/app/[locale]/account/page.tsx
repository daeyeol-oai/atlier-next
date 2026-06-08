import type { Metadata } from "next";
import { AccountPageClient } from "@/components/store/account-page-client";
import { getSession } from "@/lib/auth/session";
import { listUserOrders } from "@/lib/db/commerce";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(
    normalizeStoreLocale((await params).locale),
    "account",
  );
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  const user = await getSession();
  const orders = user ? listUserOrders(user.id) : [];
  return (
    <AccountPageClient
      locale={locale}
      serverOrders={orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        totalCents: order.totalCents,
      }))}
      user={user ? { name: user.name, email: user.email } : null}
    />
  );
}
