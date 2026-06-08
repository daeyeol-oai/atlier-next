import type { Metadata } from "next";
import { messageCatalog } from "@/lib/catalog/messages";
import { storeCopy } from "./copy";
import { storePath } from "./locale";
import type { StoreLocale } from "./types";

export type StoreMetadataPage =
  | "account"
  | "cart"
  | "checkout"
  | "checkoutSuccess"
  | "journal"
  | "product"
  | "shop"
  | "signIn"
  | "signUp"
  | "wishlist";

const pagePaths: Record<StoreMetadataPage, string> = {
  account: "/account",
  cart: "/cart",
  checkout: "/checkout",
  checkoutSuccess: "/checkout/success",
  journal: "/journal",
  product: "/shop",
  shop: "/shop",
  signIn: "/auth/sign-in",
  signUp: "/auth/sign-up",
  wishlist: "/wishlist",
};

function withoutBrandSuffix(title: string): string {
  return title.replace(/\s*\|\s*ATLIER\s*$/i, "");
}

export function getLocalizedAlternates(path: string): Metadata["alternates"] {
  return {
    languages: {
      en: storePath("en", path),
      ko: storePath("ko", path),
      "zh-CN": storePath("zh", path),
    },
  };
}

export function getStorePageMetadata(
  locale: StoreLocale,
  page: StoreMetadataPage,
  path = pagePaths[page],
): Metadata {
  const messages = messageCatalog[locale];
  const copy = storeCopy[locale];

  const values: Record<StoreMetadataPage, { title: string; description?: string }> = {
    account: {
      title: withoutBrandSuffix(messages.metadata.accountTitle),
      description: copy.accountBody,
    },
    cart: {
      title: withoutBrandSuffix(messages.metadata.cartTitle),
      description: copy.cartDisclaimer,
    },
    checkout: {
      title: withoutBrandSuffix(messages.metadata.checkoutTitle),
      description: copy.paymentDemo,
    },
    checkoutSuccess: {
      title: copy.orderSuccessKicker,
      description: copy.orderSuccessBody,
    },
    journal: { title: copy.navJournal, description: copy.featureBody },
    product: { title: copy.viewPiece },
    shop: {
      title: messages.metadata.catalogTitle,
      description: copy.shopBody,
    },
    signIn: {
      title: withoutBrandSuffix(messages.metadata.signInTitle),
      description: copy.signInBody,
    },
    signUp: {
      title: withoutBrandSuffix(messages.metadata.signUpTitle),
      description: copy.createAccountBody,
    },
    wishlist: {
      title: copy.wishlistTitle,
      description: copy.wishlistEmpty,
    },
  };

  return {
    ...values[page],
    alternates: getLocalizedAlternates(path),
  };
}
