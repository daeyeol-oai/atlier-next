import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb, withTransaction } from "@/lib/db/client";
import type {
  CartIdentity,
  OrderStatus,
  PaymentStatus,
  PostalAddress,
  SupportedLocale,
} from "@/lib/db/types";

const FREE_SHIPPING_THRESHOLD_CENTS = 100_000;
const STANDARD_SHIPPING_CENTS = 9_500;
const MOCK_TAX_RATE = 0.085;

export interface CartView {
  id: string;
  items: Array<{
    productId: string;
    slug: string;
    name: string;
    imageUrl: string | null;
    quantity: number;
    stock: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }>;
  currency: "USD";
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  updatedAt: string;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  userId: string | null;
  email: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentProvider: string;
  currency: string;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  shippingAddress: PostalAddress;
  billingAddress: PostalAddress | null;
  items: Array<{
    id: string;
    productId: string | null;
    sku: string;
    name: string;
    imageUrl: string | null;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export function createGuestCartToken(): string {
  return randomBytes(32).toString("base64url");
}

export function getCart(
  identity: CartIdentity,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): CartView {
  const cartId = getOrCreateCartId(identity, db);
  return buildCart(cartId, locale, db);
}

export function getCartIfExists(
  identity: CartIdentity,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): CartView | null {
  const cart = findCart(identity, db);
  return cart ? buildCart(cart.id, locale, db) : null;
}

export function setCartItem(
  identity: CartIdentity,
  productId: string,
  quantity: number,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): CartView {
  const cartId = getOrCreateCartId(identity, db);
  const product = db
    .prepare("SELECT price_cents, stock FROM products WHERE id = ? AND status = 'PUBLISHED'")
    .get(productId) as { price_cents: number; stock: number } | undefined;
  if (!product) throw new Error("Product is not available.");
  const normalizedQuantity = Math.min(Math.max(Math.floor(quantity), 0), Math.min(product.stock, 10));
  if (normalizedQuantity === 0) {
    db.prepare("DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?").run(cartId, productId);
  } else {
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO cart_items
        (cart_id, product_id, quantity, unit_price_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(cart_id, product_id) DO UPDATE SET
         quantity = excluded.quantity, unit_price_cents = excluded.unit_price_cents,
         updated_at = excluded.updated_at`,
    ).run(cartId, productId, normalizedQuantity, product.price_cents, now, now);
    db.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").run(now, cartId);
  }
  return buildCart(cartId, locale, db);
}

export function removeCartItem(
  identity: CartIdentity,
  productId: string,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): CartView {
  return setCartItem(identity, productId, 0, locale, db);
}

export function replaceCartItems(
  identity: CartIdentity,
  items: Array<{ productId: string; quantity: number }>,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
): CartView {
  return withTransaction(
    (transaction) => replaceCartItemsInTransaction(identity, items, locale, transaction),
    db,
  );
}

export function mergeGuestCartIntoUser(
  userId: string,
  guestToken: string,
  db: DatabaseSync = getDb(),
): void {
  withTransaction((transaction) => {
    const guestCart = findCart({ guestToken }, transaction);
    if (!guestCart) return;
    const userCartId = getOrCreateCartId({ userId }, transaction);
    const items = transaction
      .prepare("SELECT product_id, quantity, unit_price_cents FROM cart_items WHERE cart_id = ?")
      .all(guestCart.id) as Array<{
      product_id: string;
      quantity: number;
      unit_price_cents: number;
    }>;
    const now = new Date().toISOString();
    const upsert = transaction.prepare(
      `INSERT INTO cart_items
        (cart_id, product_id, quantity, unit_price_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(cart_id, product_id) DO UPDATE SET
         quantity = MIN(10, cart_items.quantity + excluded.quantity),
         unit_price_cents = excluded.unit_price_cents, updated_at = excluded.updated_at`,
    );
    for (const item of items) {
      upsert.run(
        userCartId,
        item.product_id,
        item.quantity,
        item.unit_price_cents,
        now,
        now,
      );
    }
    transaction.prepare("DELETE FROM carts WHERE id = ?").run(guestCart.id);
  }, db);
}

export function toggleWishlist(
  userId: string,
  productId: string,
  db: DatabaseSync = getDb(),
): boolean {
  const existing = db
    .prepare("SELECT 1 FROM wishlist_items WHERE user_id = ? AND product_id = ?")
    .get(userId, productId);
  if (existing) {
    db.prepare("DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?").run(
      userId,
      productId,
    );
    return false;
  }
  db.prepare(
    "INSERT INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)",
  ).run(userId, productId, new Date().toISOString());
  return true;
}

export function mergeWishlistItems(
  userId: string,
  productIds: string[],
  db: DatabaseSync = getDb(),
): number {
  const uniqueProductIds = [...new Set(productIds)].slice(0, 100);
  if (!uniqueProductIds.length) return 0;
  return withTransaction((transaction) => {
    const now = new Date().toISOString();
    const insert = transaction.prepare(
      `INSERT OR IGNORE INTO wishlist_items (user_id, product_id, created_at)
       SELECT ?, p.id, ? FROM products p
       WHERE p.id = ? AND p.status = 'PUBLISHED'`,
    );
    let merged = 0;
    for (const productId of uniqueProductIds) {
      merged += Number(insert.run(userId, now, productId).changes);
    }
    return merged;
  }, db);
}

export function listWishlist(
  userId: string,
  locale: SupportedLocale = "en",
  db: DatabaseSync = getDb(),
) {
  return db
    .prepare(
      `SELECT p.id, p.slug, p.price_cents, p.stock,
              COALESCE(pt.name, en.name, '') AS name,
              (SELECT url FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image_url
       FROM wishlist_items w JOIN products p ON p.id = w.product_id
       LEFT JOIN product_translations pt ON pt.product_id = p.id AND pt.locale = ?
       LEFT JOIN product_translations en ON en.product_id = p.id AND en.locale = 'en'
       WHERE w.user_id = ? AND p.status = 'PUBLISHED'
       ORDER BY w.created_at DESC`,
    )
    .all(locale, userId)
    .map((row) => ({
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      imageUrl: (row.image_url as string | null) ?? null,
      priceCents: row.price_cents as number,
      stock: row.stock as number,
    }));
}

export function createOrderFromCart(
  input: {
    identity: CartIdentity;
    userId?: string | null;
    email: string;
    shippingAddress: PostalAddress;
    billingAddress?: PostalAddress | null;
    locale?: SupportedLocale;
    idempotencyKey?: string | null;
    items?: Array<{ productId: string; quantity: number }>;
  },
  db: DatabaseSync = getDb(),
): OrderDetail {
  assertIdentity(input.identity);
  if (input.userId && input.identity.userId && input.userId !== input.identity.userId) {
    throw new Error("Checkout user does not match the cart owner.");
  }
  const effectiveUserId = input.userId ?? input.identity.userId ?? null;
  const scopedIdempotencyKey = input.idempotencyKey
    ? scopeIdempotencyKey(input.identity, input.idempotencyKey)
    : null;
  if (input.idempotencyKey) {
    const existing = getOrderByIdempotencyKey(input.identity, input.idempotencyKey, db);
    if (existing) return existing;
  }

  return withTransaction((transaction) => {
    if (input.idempotencyKey) {
      const existing = getOrderByIdempotencyKey(
        input.identity,
        input.idempotencyKey,
        transaction,
      );
      if (existing) return existing;
    }
    if (input.items) {
      replaceCartItemsInTransaction(
        input.identity,
        input.items,
        input.locale ?? "en",
        transaction,
      );
    }
    const cart = findCart(input.identity, transaction);
    if (!cart) throw new Error("Your cart is empty.");
    const quote = buildCart(cart.id, input.locale ?? "en", transaction);
    if (!quote.items.length) throw new Error("Your cart is empty.");

    const id = randomUUID();
    const now = new Date().toISOString();
    const orderNumber = `ATL-${now.slice(0, 4)}-${randomBytes(4).toString("hex").toUpperCase()}`;
    transaction
      .prepare(
        `INSERT INTO orders
          (id, order_number, user_id, email, status, payment_status, payment_provider,
           currency, subtotal_cents, shipping_cents, tax_cents, total_cents,
           shipping_address_json, billing_address_json, idempotency_key, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'PLACED', 'PAID', 'MOCK', 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        orderNumber,
        effectiveUserId,
        input.email.trim().toLowerCase(),
        quote.subtotalCents,
        quote.shippingCents,
        quote.taxCents,
        quote.totalCents,
        JSON.stringify(input.shippingAddress),
        input.billingAddress ? JSON.stringify(input.billingAddress) : null,
        scopedIdempotencyKey,
        now,
        now,
      );
    const insertItem = transaction.prepare(
      `INSERT INTO order_items
        (id, order_id, product_id, sku, name, image_url, quantity, unit_price_cents, total_cents)
       SELECT ?, ?, p.id, p.sku, ?, ?, ?, ?, ? FROM products p WHERE p.id = ?`,
    );
    for (const item of quote.items) {
      insertItem.run(
        randomUUID(),
        id,
        item.name,
        item.imageUrl,
        item.quantity,
        item.unitPriceCents,
        item.lineTotalCents,
        item.productId,
      );
      transaction.prepare("UPDATE products SET stock = stock - ? WHERE id = ?").run(
        item.quantity,
        item.productId,
      );
    }
    transaction.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cart.id);
    transaction.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").run(now, cart.id);
    return getOrder(id, transaction) as OrderDetail;
  }, db);
}

export function getOrderByIdempotencyKey(
  identity: CartIdentity,
  rawKey: string,
  db: DatabaseSync = getDb(),
): OrderDetail | null {
  assertIdentity(identity);
  const scopedKey = scopeIdempotencyKey(identity, rawKey);
  const row = identity.userId
    ? db
        .prepare("SELECT id FROM orders WHERE idempotency_key = ? AND user_id = ?")
        .get(scopedKey, identity.userId)
    : db
        .prepare("SELECT id FROM orders WHERE idempotency_key = ? AND user_id IS NULL")
        .get(scopedKey);
  const id = (row as { id: string } | undefined)?.id;
  return id ? getOrder(id, db) : null;
}

export function getOrder(id: string, db: DatabaseSync = getDb()): OrderDetail | null {
  const row = db.prepare("SELECT * FROM orders WHERE id = ? OR order_number = ?").get(id, id);
  return row ? mapOrder(row, db) : null;
}

export function getOrderForUser(
  id: string,
  userId: string,
  db: DatabaseSync = getDb(),
): OrderDetail | null {
  const row = db
    .prepare("SELECT * FROM orders WHERE (id = ? OR order_number = ?) AND user_id = ?")
    .get(id, id, userId);
  return row ? mapOrder(row, db) : null;
}

export function listUserOrders(
  userId: string,
  db: DatabaseSync = getDb(),
): OrderDetail[] {
  return db
    .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId)
    .map((row) => mapOrder(row, db));
}

function getOrCreateCartId(identity: CartIdentity, db: DatabaseSync): string {
  const existing = findCart(identity, db);
  if (existing) return existing.id;
  assertIdentity(identity);
  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    "INSERT OR IGNORE INTO carts (id, user_id, guest_token_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
  ).run(
    id,
    identity.userId ?? null,
    identity.guestToken ? hashToken(identity.guestToken) : null,
    now,
    now,
  );
  const created = findCart(identity, db);
  if (!created) throw new Error("Unable to create cart.");
  return created.id;
}

function replaceCartItemsInTransaction(
  identity: CartIdentity,
  items: Array<{ productId: string; quantity: number }>,
  locale: SupportedLocale,
  db: DatabaseSync,
): CartView {
  const cartId = getOrCreateCartId(identity, db);
  db.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cartId);
  const now = new Date().toISOString();
  const productStatement = db.prepare(
    "SELECT price_cents, stock FROM products WHERE id = ? AND status = 'PUBLISHED'",
  );
  const insertStatement = db.prepare(
    `INSERT INTO cart_items
      (cart_id, product_id, quantity, unit_price_cents, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const quantities = new Map<string, number>();
  for (const item of items) {
    if (!item.productId || !Number.isFinite(item.quantity)) continue;
    const quantity = Math.max(0, Math.floor(item.quantity));
    if (quantity > 0) {
      quantities.set(
        item.productId,
        Math.min(10, (quantities.get(item.productId) ?? 0) + quantity),
      );
    }
  }
  for (const [productId, requestedQuantity] of quantities) {
    const product = productStatement.get(productId) as
      | { price_cents: number; stock: number }
      | undefined;
    if (!product) throw new Error(`Product is not available: ${productId}`);
    const quantity = Math.min(requestedQuantity, product.stock);
    if (quantity > 0) {
      insertStatement.run(cartId, productId, quantity, product.price_cents, now, now);
    }
  }
  db.prepare("UPDATE carts SET updated_at = ? WHERE id = ?").run(now, cartId);
  return buildCart(cartId, locale, db);
}

function findCart(identity: CartIdentity, db: DatabaseSync): { id: string } | null {
  assertIdentity(identity);
  const row = identity.userId
    ? db.prepare("SELECT id FROM carts WHERE user_id = ?").get(identity.userId)
    : db
        .prepare("SELECT id FROM carts WHERE guest_token_hash = ?")
        .get(hashToken(identity.guestToken as string));
  return (row as { id: string } | undefined) ?? null;
}

function buildCart(cartId: string, locale: SupportedLocale, db: DatabaseSync): CartView {
  const cart = db.prepare("SELECT updated_at FROM carts WHERE id = ?").get(cartId) as
    | { updated_at: string }
    | undefined;
  if (!cart) throw new Error("Cart not found.");
  const items = db
    .prepare(
      `SELECT ci.product_id, ci.quantity, p.price_cents AS current_price_cents, p.slug, p.stock,
              COALESCE(pt.name, en.name, '') AS name,
              (SELECT url FROM product_images WHERE product_id = p.id ORDER BY position LIMIT 1) AS image_url
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       LEFT JOIN product_translations pt ON pt.product_id = p.id AND pt.locale = ?
       LEFT JOIN product_translations en ON en.product_id = p.id AND en.locale = 'en'
       WHERE ci.cart_id = ? AND p.status = 'PUBLISHED'
       ORDER BY ci.created_at ASC`,
    )
    .all(locale, cartId)
    .map((row) => {
      const quantity = Math.min(row.quantity as number, row.stock as number);
      const unitPriceCents = row.current_price_cents as number;
      return {
        productId: row.product_id as string,
        slug: row.slug as string,
        name: row.name as string,
        imageUrl: (row.image_url as string | null) ?? null,
        quantity,
        stock: row.stock as number,
        unitPriceCents,
        lineTotalCents: unitPriceCents * quantity,
      };
    })
    .filter((item) => item.quantity > 0);
  const subtotalCents = items.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
      ? 0
      : STANDARD_SHIPPING_CENTS;
  const taxCents = Math.round(subtotalCents * MOCK_TAX_RATE);
  return {
    id: cartId,
    items,
    currency: "USD",
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents: subtotalCents + shippingCents + taxCents,
    updatedAt: cart.updated_at,
  };
}

function mapOrder(row: Record<string, unknown>, db: DatabaseSync): OrderDetail {
  const items = db
    .prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid ASC")
    .all(row.id as string)
    .map((item) => ({
      id: item.id as string,
      productId: (item.product_id as string | null) ?? null,
      sku: item.sku as string,
      name: item.name as string,
      imageUrl: (item.image_url as string | null) ?? null,
      quantity: item.quantity as number,
      unitPriceCents: item.unit_price_cents as number,
      totalCents: item.total_cents as number,
    }));
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    userId: (row.user_id as string | null) ?? null,
    email: row.email as string,
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    paymentProvider: row.payment_provider as string,
    currency: row.currency as string,
    subtotalCents: row.subtotal_cents as number,
    shippingCents: row.shipping_cents as number,
    taxCents: row.tax_cents as number,
    totalCents: row.total_cents as number,
    shippingAddress: JSON.parse(row.shipping_address_json as string) as PostalAddress,
    billingAddress: row.billing_address_json
      ? (JSON.parse(row.billing_address_json as string) as PostalAddress)
      : null,
    items,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function assertIdentity(identity: CartIdentity): void {
  if (!identity.userId && !identity.guestToken) {
    throw new Error("A user id or guest cart token is required.");
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function scopeIdempotencyKey(identity: CartIdentity, key: string): string {
  const owner = identity.userId
    ? `user:${identity.userId}`
    : `guest:${hashToken(identity.guestToken as string)}`;
  return createHash("sha256").update(`${owner}:${key}`).digest("hex");
}
