"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { createCartQuoteFromProducts } from "@/lib/store/cart";
import { storeCopy } from "@/lib/store/copy";
import { formatPrice, storePath } from "@/lib/store/locale";
import type {
  CheckoutCustomer,
  LocalizedProduct,
  MockOrder,
  StoreLocale,
} from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

export function CheckoutPageClient({
  locale,
  products,
}: {
  locale: StoreLocale;
  products: LocalizedProduct[];
}) {
  const copy = storeCopy[locale];
  const router = useRouter();
  const { hydrated, items, completeOrder } = useCommerce();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const idempotencyKey = useRef<string | null>(null);
  const quote = createCartQuoteFromProducts(items, products);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const customer: CheckoutCustomer = {
      email: String(form.get("email") ?? ""),
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      address: String(form.get("address") ?? ""),
      apartment: String(form.get("apartment") ?? ""),
      city: String(form.get("city") ?? ""),
      region: String(form.get("region") ?? ""),
      postalCode: String(form.get("postalCode") ?? ""),
      country: String(form.get("country") ?? ""),
    };

    try {
      idempotencyKey.current ??= window.crypto.randomUUID();
      const response = await fetch("/api/checkout/mock", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": idempotencyKey.current,
        },
        body: JSON.stringify({ items, customer, locale }),
      });
      const data = (await response.json()) as { order?: MockOrder; error?: string };
      if (!response.ok || !data.order) {
        throw new Error(data.error || copy.unableToPlaceOrder);
      }
      completeOrder(data.order);
      idempotencyKey.current = null;
      window.dispatchEvent(
        new CustomEvent("atelier:commerce", {
          detail: { action: "checkout.complete", orderId: data.order.id },
        }),
      );
      router.push(
        `${storePath(locale, "/checkout/success")}?order=${encodeURIComponent(data.order.id)}`,
      );
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : copy.unableToPlaceOrder,
      );
      setSubmitting(false);
    }
  };

  if (!hydrated) {
    return (
      <main className="qm-commerce-page">
        <div className="qm-loading-rule" aria-label={copy.loadingCheckout} />
      </main>
    );
  }

  if (!quote.lines.length) {
    return (
      <main className="qm-commerce-page">
        <section className="qm-empty-state">
          <h1>{copy.cartEmptyTitle}</h1>
          <p>{copy.cartEmptyBody}</p>
          <Link className="qm-button qm-button-dark" href={storePath(locale, "/shop")}>
            {copy.continueShopping}
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="qm-commerce-page qm-checkout-page">
      <header className="qm-commerce-intro compact-intro">
        <p className="qm-kicker">03 · {copy.checkout}</p>
        <h1>{copy.checkoutTitle}</h1>
      </header>
      <form className="qm-checkout-layout" onSubmit={handleSubmit}>
        <div className="qm-checkout-form">
          <fieldset>
            <legend>01 · {copy.contact}</legend>
            <label className="wide">
              <span>{copy.email}</span>
              <input autoComplete="email" name="email" required type="email" />
            </label>
          </fieldset>
          <fieldset>
            <legend>02 · {copy.delivery}</legend>
            <div className="qm-form-grid">
              <label>
                <span>{copy.firstName}</span>
                <input autoComplete="given-name" name="firstName" required />
              </label>
              <label>
                <span>{copy.lastName}</span>
                <input autoComplete="family-name" name="lastName" required />
              </label>
              <label className="wide">
                <span>{copy.address}</span>
                <input autoComplete="street-address" name="address" required />
              </label>
              <label className="wide">
                <span>{copy.apartment}</span>
                <input name="apartment" />
              </label>
              <label>
                <span>{copy.city}</span>
                <input autoComplete="address-level2" name="city" required />
              </label>
              <label>
                <span>{copy.region}</span>
                <input autoComplete="address-level1" name="region" required />
              </label>
              <label>
                <span>{copy.postalCode}</span>
                <input autoComplete="postal-code" name="postalCode" required />
              </label>
              <label>
                <span>{copy.country}</span>
                <select defaultValue="US" name="country" required>
                  <option value="US">{copy.countryUnitedStates}</option>
                  <option value="KR">{copy.countrySouthKorea}</option>
                  <option value="CN">{copy.countryChina}</option>
                  <option value="JP">{copy.countryJapan}</option>
                  <option value="GB">{copy.countryUnitedKingdom}</option>
                </select>
              </label>
            </div>
          </fieldset>
          <fieldset>
            <legend>03 · {copy.payment}</legend>
            <p className="qm-demo-note">{copy.paymentDemo}</p>
            <div className="qm-demo-payment" aria-label={copy.payment}>
              <div>
                <span>{copy.cardNumber}</span>
                <strong>DEMO ···· 4242</strong>
              </div>
              <div>
                <span>{copy.expiry}</span>
                <strong>12 / 30</strong>
              </div>
              <div>
                <span>{copy.securityCode}</span>
                <strong>•••</strong>
              </div>
            </div>
          </fieldset>
          {error ? (
            <p className="qm-form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="qm-button qm-button-dark" disabled={submitting} type="submit">
            {submitting ? copy.processing : copy.payNow}
          </button>
        </div>
        <aside className="qm-order-summary qm-checkout-summary">
          <h2>{copy.orderSummary}</h2>
          <div className="qm-checkout-products">
            {quote.lines.map((line) => (
              <article key={line.product.id}>
                <div className="qm-checkout-thumb">
                  <Image
                    alt=""
                    fill
                    sizes="72px"
                    src={line.product.image}
                  />
                </div>
                <div>
                  <strong>{line.product.name}</strong>
                  <span>
                    {copy.quantity} {line.quantity}
                  </span>
                </div>
                <p>{formatPrice(line.lineTotalCents, locale)}</p>
              </article>
            ))}
          </div>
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
        </aside>
      </form>
    </main>
  );
}
