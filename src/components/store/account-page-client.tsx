"use client";

import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, storePath } from "@/lib/store/locale";
import type { StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

type AccountUser = { name: string; email: string };
type AccountOrder = {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalCents: number;
};

export function AccountPageClient({
  locale,
  user,
  serverOrders,
}: {
  locale: StoreLocale;
  user: AccountUser | null;
  serverOrders: AccountOrder[];
}) {
  const copy = storeCopy[locale];
  const router = useRouter();
  const { orders, wishlist } = useCommerce();
  const visibleOrders = user
    ? serverOrders
    : orders.map((order) => ({
        id: order.id,
        orderNumber: order.id,
        createdAt: order.createdAt,
        totalCents: order.totalCents,
      }));

  const signOut = async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) return;
    window.dispatchEvent(
      new CustomEvent("atelier:auth-changed", {
        detail: { status: "signed-out" },
      }),
    );
    router.refresh();
  };

  return (
    <main className="qm-commerce-page">
      <header className="qm-commerce-intro">
        <p className="qm-kicker">{copy.accountKicker}</p>
        <h1>{copy.accountTitle}</h1>
        <p>{copy.accountBody}</p>
      </header>
      <section className="qm-account-grid">
        <article className="qm-account-card qm-account-access">
          <p className="qm-kicker">01 · {copy.account}</p>
          {user ? (
            <>
              <h2>{user.name}</h2>
              <p>
                {copy.signedInAs}<br />
                {user.email}
              </p>
              <div>
                <button className="qm-button qm-button-outline" onClick={signOut} type="button">
                  {copy.signOut}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>{copy.signIn}</h2>
              <p>{copy.accountBody}</p>
              <div>
                <Link
                  className="qm-button qm-button-dark"
                  href={storePath(locale, "/auth/sign-in")}
                >
                  {copy.signIn}
                </Link>
                <Link
                  className="qm-button qm-button-outline"
                  href={storePath(locale, "/auth/sign-up")}
                >
                  {copy.createAccount}
                </Link>
              </div>
            </>
          )}
        </article>
        <article className="qm-account-card">
          <p className="qm-kicker">02 · {copy.wishlist}</p>
          <strong className="qm-account-number">{wishlist.length}</strong>
          <Link className="qm-text-link" href={storePath(locale, "/wishlist")}>
            {copy.viewSaved} <ArrowRight aria-hidden="true" size={14} weight="light" />
          </Link>
        </article>
        <article className="qm-account-card qm-account-orders">
          <p className="qm-kicker">03 · {copy.recentOrders}</p>
          {visibleOrders.length ? (
            <div>
              {visibleOrders.slice(0, 4).map((order) => (
                <div className="qm-account-order" key={order.id}>
                  <span>{order.orderNumber}</span>
                  <span>
                    {new Date(order.createdAt).toLocaleDateString(
                      locale === "zh" ? "zh-CN" : locale,
                    )}
                  </span>
                  <strong>{formatPrice(order.totalCents, locale)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <p>{copy.noOrders}</p>
          )}
        </article>
      </section>
    </main>
  );
}
