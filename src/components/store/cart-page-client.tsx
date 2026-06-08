"use client";

import Image from "next/image";
import Link from "next/link";
import { createCartQuoteFromProducts } from "@/lib/store/cart";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, storePath } from "@/lib/store/locale";
import type { LocalizedProduct, StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

export function CartPageClient({
  locale,
  products,
}: {
  locale: StoreLocale;
  products: LocalizedProduct[];
}) {
  const copy = storeCopy[locale];
  const { hydrated, items, removeItem, setQuantity } = useCommerce();
  const quote = createCartQuoteFromProducts(items, products);

  if (!hydrated) {
    return (
      <main className="qm-commerce-page">
        <div className="qm-loading-rule" aria-label={copy.loadingCart} />
      </main>
    );
  }

  return (
    <main className="qm-commerce-page">
      <header className="qm-commerce-intro compact-intro">
        <p className="qm-kicker">01 · {copy.cart}</p>
        <h1>{copy.cartTitle}</h1>
      </header>
      {!quote.lines.length ? (
        <section className="qm-empty-state">
          <h2>{copy.cartEmptyTitle}</h2>
          <p>{copy.cartEmptyBody}</p>
          <Link className="qm-button qm-button-dark" href={storePath(locale, "/shop")}>
            {copy.continueShopping}
          </Link>
        </section>
      ) : (
        <div className="qm-cart-layout">
          <section className="qm-cart-lines" aria-label={copy.cartTitle}>
            {quote.lines.map((line) => (
              <article className="qm-cart-line" key={line.product.id}>
                <Link
                  className="qm-cart-line-image"
                  href={storePath(locale, `/product/${line.product.slug}`)}
                >
                  <Image
                    alt={line.product.imageAlt}
                    fill
                    sizes="(max-width: 680px) 34vw, 180px"
                    src={line.product.image}
                  />
                </Link>
                <div className="qm-cart-line-copy">
                  <div>
                    <Link href={storePath(locale, `/product/${line.product.slug}`)}>
                      <h2>{line.product.name}</h2>
                    </Link>
                    <p>{line.product.subtitle}</p>
                  </div>
                  <label className="qm-quantity-field">
                    <span>{copy.quantity}</span>
                    <select
                      aria-label={`${copy.quantity}: ${line.product.name}`}
                      onChange={(event) =>
                        setQuantity(line.product.id, Number(event.target.value))
                      }
                      value={line.quantity}
                    >
                      {Array.from({ length: Math.min(10, line.product.stock) }, (_, index) => (
                        <option key={index + 1} value={index + 1}>
                          {index + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button onClick={() => removeItem(line.product.id)} type="button">
                    {copy.remove}
                  </button>
                </div>
                <p className="qm-cart-line-price">
                  {formatPrice(line.lineTotalCents, locale)}
                </p>
              </article>
            ))}
          </section>
          <aside className="qm-order-summary">
            <h2>{copy.orderSummary}</h2>
            <dl>
              <div>
                <dt>{copy.subtotal}</dt>
                <dd>{formatPrice(quote.subtotalCents, locale)}</dd>
              </div>
              <div>
                <dt>{copy.shipping}</dt>
                <dd>
                  {quote.shippingCents
                    ? formatPrice(quote.shippingCents, locale)
                    : copy.complimentary}
                </dd>
              </div>
              <div>
                <dt>{copy.estimatedTax}</dt>
                <dd>{formatPrice(quote.taxCents, locale)}</dd>
              </div>
              <div className="qm-summary-total">
                <dt>{copy.total}</dt>
                <dd>{formatPrice(quote.totalCents, locale)}</dd>
              </div>
            </dl>
            <Link
              className="qm-button qm-button-dark qm-checkout-link"
              href={storePath(locale, "/checkout")}
            >
              {copy.checkout}
            </Link>
            <p>{copy.cartDisclaimer}</p>
          </aside>
        </div>
      )}
    </main>
  );
}
