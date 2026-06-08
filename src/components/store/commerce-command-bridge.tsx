"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { storePath } from "@/lib/store/locale";
import type { StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

export type CommerceCommand =
  | { action: "catalog.search"; query: string }
  | { action: "catalog.filter"; category: string }
  | { action: "product.open"; slug: string }
  | { action: "cart.add"; productId: string; quantity?: number }
  | { action: "cart.remove"; productId: string }
  | { action: "cart.set_quantity"; productId: string; quantity: number }
  | { action: "cart.open" }
  | { action: "wishlist.toggle"; productId: string }
  | { action: "wishlist.open" }
  | { action: "checkout.open" }
  | { action: "account.open" };

declare global {
  interface WindowEventMap {
    "atelier:command": CustomEvent<CommerceCommand>;
  }
}

export function CommerceCommandBridge({ locale }: { locale: StoreLocale }) {
  const router = useRouter();
  const { addItem, removeItem, setQuantity, toggleWishlist } = useCommerce();

  useEffect(() => {
    const handleCommand = (event: CustomEvent<CommerceCommand>) => {
      const command = event.detail;
      switch (command.action) {
        case "catalog.search":
          router.push(
            `${storePath(locale, "/shop")}?query=${encodeURIComponent(command.query)}`,
          );
          break;
        case "catalog.filter":
          router.push(
            `${storePath(locale, "/shop")}?category=${encodeURIComponent(command.category)}`,
          );
          break;
        case "product.open":
          router.push(storePath(locale, `/product/${command.slug}`));
          break;
        case "cart.add":
          addItem(command.productId, command.quantity);
          break;
        case "cart.remove":
          removeItem(command.productId);
          break;
        case "cart.set_quantity":
          setQuantity(command.productId, command.quantity);
          break;
        case "cart.open":
          router.push(storePath(locale, "/cart"));
          break;
        case "wishlist.toggle":
          toggleWishlist(command.productId);
          break;
        case "wishlist.open":
          router.push(storePath(locale, "/wishlist"));
          break;
        case "checkout.open":
          router.push(storePath(locale, "/checkout"));
          break;
        case "account.open":
          router.push(storePath(locale, "/account"));
          break;
      }
    };

    window.addEventListener("atelier:command", handleCommand);
    return () => window.removeEventListener("atelier:command", handleCommand);
  }, [addItem, locale, removeItem, router, setQuantity, toggleWishlist]);

  return null;
}
