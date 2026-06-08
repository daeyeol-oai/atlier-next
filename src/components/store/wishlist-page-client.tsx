"use client";

import Link from "next/link";
import { storeCopy } from "@/lib/store/copy";
import { storePath } from "@/lib/store/locale";
import type { LocalizedProduct, StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";
import { ProductCard } from "./product-card";

export function WishlistPageClient({
  locale,
  products,
}: {
  locale: StoreLocale;
  products: LocalizedProduct[];
}) {
  const copy = storeCopy[locale];
  const { hydrated, wishlist } = useCommerce();
  const savedProducts = products.filter((product) =>
    wishlist.includes(product.id),
  );

  return (
    <main className="qm-commerce-page">
      <header className="qm-commerce-intro">
        <p className="qm-kicker">02 · {copy.wishlist}</p>
        <h1>{copy.wishlistTitle}</h1>
        <p>{copy.wishlistEmpty}</p>
      </header>
      {!hydrated ? (
        <div className="qm-loading-rule" aria-label={copy.loadingWishlist} />
      ) : savedProducts.length ? (
        <div className="qm-product-grid">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} locale={locale} product={product} />
          ))}
        </div>
      ) : (
        <section className="qm-empty-state">
          <p>{copy.wishlistEmpty}</p>
          <Link className="qm-button qm-button-dark" href={storePath(locale, "/shop")}>
            {copy.continueShopping}
          </Link>
        </section>
      )}
    </main>
  );
}
