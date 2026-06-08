import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import {
  OrderStatusTransitionError,
  updateOrderStatus,
} from "@/lib/db/admin";
import { createDatabase } from "@/lib/db/client";
import { createOrderFromCart, setCartItem } from "@/lib/db/commerce";
import { createUser } from "@/lib/db/users";

describe("administrator order status inventory", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createDatabase(":memory:");
  });

  afterEach(() => {
    db.close();
  });

  it("restores stock once when an order is cancelled and forbids reopening", () => {
    const user = createUser(
      {
        email: "cancel-order@example.com",
        name: "Cancel Order",
        passwordHash: hashPassword("CancelOrder!2026"),
      },
      db,
    );
    const identity = { userId: user.id };
    const initialStock = (
      db.prepare("SELECT stock FROM products WHERE id = ?").get("prd_hida_chair") as {
        stock: number;
      }
    ).stock;
    setCartItem(identity, "prd_hida_chair", 2, "en", db);
    const order = createOrderFromCart(
      {
        identity,
        userId: user.id,
        email: user.email,
        shippingAddress: {
          name: user.name,
          line1: "14 Gallery Lane",
          city: "New York",
          region: "NY",
          postalCode: "10013",
          country: "US",
        },
        idempotencyKey: "cancel-order-0001",
      },
      db,
    );

    expect(updateOrderStatus(order.id, "CANCELLED", undefined, db)).toBe(true);
    expect(updateOrderStatus(order.id, "CANCELLED", undefined, db)).toBe(true);
    const restoredStock = (
      db.prepare("SELECT stock FROM products WHERE id = ?").get("prd_hida_chair") as {
        stock: number;
      }
    ).stock;
    expect(restoredStock).toBe(initialStock);
    const payment = db
      .prepare("SELECT payment_status FROM orders WHERE id = ?")
      .get(order.id) as { payment_status: string };
    expect(payment.payment_status).toBe("REFUNDED");
    expect(() => updateOrderStatus(order.id, "PROCESSING", undefined, db)).toThrowError(
      OrderStatusTransitionError,
    );
    const auditCount = db
      .prepare(
        "SELECT COUNT(*) AS count FROM audit_events WHERE entity_id = ? AND action = 'order.status.updated'",
      )
      .get(order.id) as { count: number };
    expect(auditCount.count).toBe(1);
  });
});
