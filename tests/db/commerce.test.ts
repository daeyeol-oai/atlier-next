import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import { createDatabase } from "@/lib/db/client";
import {
  createOrderFromCart,
  getCart,
  getOrderForUser,
  setCartItem,
} from "@/lib/db/commerce";
import type { PostalAddress } from "@/lib/db/types";
import { createUser } from "@/lib/db/users";

const shippingAddress: PostalAddress = {
  name: "Avery Stone",
  line1: "14 Gallery Lane",
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
};

describe("persistent mock checkout", () => {
  let db: DatabaseSync;
  let ownerId: string;
  let otherUserId: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    ownerId = createUser(
      {
        email: "order-owner@example.com",
        name: "Order Owner",
        passwordHash: hashPassword("OrderOwner!2026"),
      },
      db,
    ).id;
    otherUserId = createUser(
      {
        email: "other-shopper@example.com",
        name: "Other Shopper",
        passwordHash: hashPassword("OtherShopper!2026"),
      },
      db,
    ).id;
  });

  afterAll(() => {
    db.close();
  });

  it("converts a localized cart to a paid mock order exactly once", () => {
    const identity = { userId: ownerId };
    const cart = setCartItem(identity, "prd_hida_chair", 2, "zh", db);

    expect(cart).toMatchObject({
      subtotalCents: 134_000,
      shippingCents: 0,
      taxCents: 11_390,
      totalCents: 145_390,
    });
    expect(cart.items[0]).toMatchObject({
      productId: "prd_hida_chair",
      quantity: 2,
      name: "飞驒纸绳椅",
    });

    const order = createOrderFromCart(
      {
        identity,
        userId: ownerId,
        email: "ORDER-OWNER@example.com",
        shippingAddress,
        locale: "zh",
        idempotencyKey: "checkout-owner-0001",
      },
      db,
    );

    expect(order).toMatchObject({
      userId: ownerId,
      email: "order-owner@example.com",
      status: "PLACED",
      paymentStatus: "PAID",
      paymentProvider: "MOCK",
      totalCents: cart.totalCents,
    });
    expect(order.items).toHaveLength(1);
    expect(getCart(identity, "en", db).items).toEqual([]);

    const retry = createOrderFromCart(
      {
        identity,
        userId: ownerId,
        email: "order-owner@example.com",
        shippingAddress,
        idempotencyKey: "checkout-owner-0001",
      },
      db,
    );
    const stock = db
      .prepare("SELECT stock FROM products WHERE id = ?")
      .get("prd_hida_chair") as { stock: number };

    expect(retry.id).toBe(order.id);
    expect(retry.orderNumber).toBe(order.orderNumber);
    expect(stock.stock).toBe(16);
  });

  it("does not return another shopper's order through ownership lookup", () => {
    const row = db
      .prepare("SELECT id FROM orders WHERE user_id = ? LIMIT 1")
      .get(ownerId) as { id: string };

    expect(getOrderForUser(row.id, ownerId, db)?.userId).toBe(ownerId);
    expect(getOrderForUser(row.id, otherUserId, db)).toBeNull();
  });

  it("reprices an existing cart from the current published catalog at checkout", () => {
    const identity = { userId: otherUserId };
    const original = db
      .prepare("SELECT price_cents FROM products WHERE id = ?")
      .get("prd_disc_table") as { price_cents: number };
    setCartItem(identity, "prd_disc_table", 1, "en", db);
    db.prepare("UPDATE products SET price_cents = ? WHERE id = ?").run(
      original.price_cents + 10_000,
      "prd_disc_table",
    );

    const repriced = getCart(identity, "en", db);
    const order = createOrderFromCart(
      {
        identity,
        userId: otherUserId,
        email: "other-shopper@example.com",
        shippingAddress,
        idempotencyKey: "checkout-reprice-0001",
      },
      db,
    );

    expect(repriced.items[0].unitPriceCents).toBe(original.price_cents + 10_000);
    expect(order.items[0].unitPriceCents).toBe(original.price_cents + 10_000);
    db.prepare("UPDATE products SET price_cents = ? WHERE id = ?").run(
      original.price_cents,
      "prd_disc_table",
    );
  });
});
