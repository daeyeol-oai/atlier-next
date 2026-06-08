"use client";

import { useEffect, useRef, useState } from "react";
import { storeCopy } from "@/lib/store/copy";
import type { LocalizedProduct, StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

export function ProductActions({
  product,
  locale,
}: {
  product: LocalizedProduct;
  locale: StoreLocale;
}) {
  const copy = storeCopy[locale];
  const { addItem, hydrated, items, wishlist, toggleWishlist } = useCommerce();
  const [status, setStatus] = useState<"idle" | "saving" | "added" | "error">(
    "idle",
  );
  const resetTimerRef = useRef<number | null>(null);
  const saved = wishlist.includes(product.id);
  const cartQuantity =
    items.find((item) => item.productId === product.id)?.quantity ?? 0;
  const maximumQuantity = Math.min(10, Math.max(0, product.stock));
  const unavailable = maximumQuantity === 0;
  const atLimit = !unavailable && cartQuantity >= maximumQuantity;
  const disabled = !hydrated || unavailable || atLimit || status === "saving";

  useEffect(
    () => () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    },
    [],
  );

  const scheduleReset = () => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setStatus("idle");
      resetTimerRef.current = null;
    }, 1800);
  };

  const handleAdd = async () => {
    if (disabled) return;
    const quantityBefore = cartQuantity;
    setStatus("saving");
    const result = await addItem(product.id);
    const persistedQuantity =
      result.items.find((item) => item.productId === product.id)?.quantity ?? 0;
    if (result.persisted && persistedQuantity > quantityBefore) {
      setStatus("added");
      window.dispatchEvent(
        new CustomEvent("atelier:commerce", {
          detail: { action: "cart.add", productId: product.id, quantity: 1 },
        }),
      );
    } else {
      setStatus("error");
    }
    scheduleReset();
  };

  const handleSave = () => {
    toggleWishlist(product.id);
    window.dispatchEvent(
      new CustomEvent("atelier:commerce", {
        detail: { action: "wishlist.toggle", productId: product.id },
      }),
    );
  };

  const addLabel = unavailable
    ? copy.outOfStock
    : status === "saving"
      ? copy.addingToCart
      : status === "added"
        ? copy.addedToCart
        : status === "error"
          ? copy.unableToAdd
          : atLimit
            ? copy.maximumInCart
            : copy.addToCart;

  return (
    <div className="qm-product-actions">
      <button
        aria-disabled={disabled}
        className="qm-button qm-button-dark"
        disabled={disabled}
        onClick={() => void handleAdd()}
        type="button"
      >
        <span aria-live="polite">{addLabel}</span>
      </button>
      <button
        className={`qm-button qm-button-outline ${saved ? "is-saved" : ""}`}
        onClick={handleSave}
        type="button"
      >
        {saved ? copy.saved : copy.save}
      </button>
    </div>
  );
}
