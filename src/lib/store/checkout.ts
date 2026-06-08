import { createCartQuote } from "./cart";
import type {
  CartItem,
  CheckoutCustomer,
  MockOrder,
  StoreLocale,
} from "./types";

export function validateCheckoutCustomer(customer: CheckoutCustomer) {
  const required: Array<keyof CheckoutCustomer> = [
    "email",
    "firstName",
    "lastName",
    "address",
    "city",
    "region",
    "postalCode",
    "country",
  ];

  const missing = required.filter(
    (field) => !String(customer[field] ?? "").trim(),
  );
  if (missing.length) {
    throw new Error(`Missing checkout fields: ${missing.join(", ")}`);
  }
  if (!/^\S+@\S+\.\S+$/.test(customer.email)) {
    throw new Error("A valid email address is required.");
  }
}

export function createMockOrder(input: {
  items: CartItem[];
  customer: CheckoutCustomer;
  locale?: StoreLocale;
  now?: Date;
  orderId?: string;
}): MockOrder {
  validateCheckoutCustomer(input.customer);
  const quote = createCartQuote(input.items, input.locale ?? "en");
  if (!quote.lines.length) throw new Error("Your cart is empty.");

  const now = input.now ?? new Date();
  const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();

  return {
    id: input.orderId ?? `ATL-${now.getFullYear()}-${suffix}`,
    createdAt: now.toISOString(),
    status: "paid",
    paymentMethod: "mock_card",
    customer: input.customer,
    quote,
  };
}
