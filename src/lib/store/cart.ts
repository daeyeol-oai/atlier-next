import { getProductById } from "./catalog";
import type {
  CartItem,
  CartQuote,
  LocalizedProduct,
  StoreLocale,
} from "./types";

export const FREE_SHIPPING_THRESHOLD_CENTS = 100000;
export const STANDARD_SHIPPING_CENTS = 9500;
export const MOCK_TAX_RATE = 0.085;

export function sanitizeCartItems(items: CartItem[]) {
  const quantities = new Map<string, number>();

  for (const item of items) {
    if (!item?.productId || !Number.isFinite(item.quantity)) continue;
    const quantity = Math.max(0, Math.min(10, Math.floor(item.quantity)));
    if (quantity > 0) {
      quantities.set(
        item.productId,
        Math.min(10, (quantities.get(item.productId) ?? 0) + quantity),
      );
    }
  }

  return Array.from(quantities, ([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export function createCartQuote(
  items: CartItem[],
  locale: StoreLocale = "en",
): CartQuote {
  const products = sanitizeCartItems(items).flatMap((item) => {
    const product = getProductById(item.productId, locale);
    return product ? [product] : [];
  });
  return createCartQuoteFromProducts(items, products);
}

export function createCartQuoteFromProducts(
  items: CartItem[],
  products: LocalizedProduct[],
): CartQuote {
  const productIndex = new Map(products.map((product) => [product.id, product]));
  const lines = sanitizeCartItems(items).flatMap((item) => {
    const product = productIndex.get(item.productId);
    if (!product || product.stock < 1) return [];
    const quantity = Math.min(item.quantity, product.stock);
    return [
      {
        product,
        quantity,
        lineTotalCents: product.priceCents * quantity,
      },
    ];
  });

  const subtotalCents = lines.reduce(
    (total, line) => total + line.lineTotalCents,
    0,
  );
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
      ? 0
      : STANDARD_SHIPPING_CENTS;
  const taxCents = Math.round(subtotalCents * MOCK_TAX_RATE);

  return {
    lines,
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents: subtotalCents + shippingCents + taxCents,
    currency: "USD",
  };
}
