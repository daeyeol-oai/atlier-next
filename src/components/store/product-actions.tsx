"use client";

import { useState } from "react";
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
  const { addItem, wishlist, toggleWishlist } = useCommerce();
  const [added, setAdded] = useState(false);
  const saved = wishlist.includes(product.id);

  const handleAdd = () => {
    addItem(product.id);
    setAdded(true);
    window.dispatchEvent(
      new CustomEvent("atelier:commerce", {
        detail: { action: "cart.add", productId: product.id, quantity: 1 },
      }),
    );
    window.setTimeout(() => setAdded(false), 1800);
  };

  const handleSave = () => {
    toggleWishlist(product.id);
    window.dispatchEvent(
      new CustomEvent("atelier:commerce", {
        detail: { action: "wishlist.toggle", productId: product.id },
      }),
    );
  };

  return (
    <div className="qm-product-actions">
      <button className="qm-button qm-button-dark" onClick={handleAdd} type="button">
        {added ? copy.addedToCart : copy.addToCart}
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
