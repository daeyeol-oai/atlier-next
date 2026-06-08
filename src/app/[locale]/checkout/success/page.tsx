import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getOrder, getOrderForUser } from "@/lib/db/commerce";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, normalizeStoreLocale, storePath } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";
import { ORDER_RECEIPT_COOKIE } from "@/lib/store/server-identity";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(
    normalizeStoreLocale((await params).locale),
    "checkoutSuccess",
  );
}

export default async function CheckoutSuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ order?: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  const copy = storeCopy[locale];
  const orderNumber = (await searchParams).order?.trim();
  if (!orderNumber) notFound();
  const user = await getSession();
  const receipt = (await cookies()).get(ORDER_RECEIPT_COOKIE)?.value;
  const storedOrder = user
    ? getOrderForUser(orderNumber, user.id)
    : receipt === orderNumber
      ? getOrder(orderNumber)
      : null;
  if (!storedOrder) notFound();

  return (
    <main className="qm-commerce-page qm-success-page">
      <section className="qm-success-panel" data-order-id={orderNumber}>
        <p className="qm-kicker">{copy.orderSuccessKicker}</p>
        <h1>{copy.orderSuccessTitle}</h1>
        <p>{copy.orderSuccessBody}</p>
        <dl>
          <div>
            <dt>{copy.orderNumber}</dt>
            <dd>{orderNumber}</dd>
          </div>
          <div>
            <dt>{copy.total}</dt>
            <dd>{formatPrice(storedOrder.totalCents, locale)}</dd>
          </div>
        </dl>
        <div className="qm-success-actions">
          <Link className="qm-button qm-button-dark" href={storePath(locale, "/shop")}>
            {copy.backToShop}
          </Link>
          <Link className="qm-button qm-button-outline" href={storePath(locale, "/account")}>
            {copy.account}
          </Link>
        </div>
      </section>
    </main>
  );
}
