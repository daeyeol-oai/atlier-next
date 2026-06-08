export { locales as STORE_LOCALES } from "@/lib/catalog";
export type {
  LocalizedProduct,
  ProductCategory,
  ProductTranslation,
  StoreLocale,
} from "@/lib/catalog";
export type { CatalogProduct as Product } from "@/lib/catalog";

import type { LocalizedProduct } from "@/lib/catalog";

export type CartItem = {
  productId: string;
  quantity: number;
};

export type CartLine = {
  product: LocalizedProduct;
  quantity: number;
  lineTotalCents: number;
};

export type CartQuote = {
  lines: CartLine[];
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: "USD";
};

export type CheckoutCustomer = {
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  apartment?: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
};

export type MockOrder = {
  id: string;
  createdAt: string;
  status: "paid";
  paymentMethod: "mock_card";
  customer: CheckoutCustomer;
  quote: CartQuote;
};

export type CommerceOrderSummary = {
  id: string;
  createdAt: string;
  totalCents: number;
};
