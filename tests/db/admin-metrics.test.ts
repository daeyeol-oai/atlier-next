import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getNetSalesSummary, listCustomerCommerceSummaries } from "@/lib/db/admin";
import { createDatabase } from "@/lib/db/client";

interface OrderFixture {
  id: string;
  createdAt: string;
  totalCents: number;
  status?: "PLACED" | "PROCESSING" | "FULFILLED" | "CANCELLED";
  paymentStatus?: "PENDING" | "PAID" | "REFUNDED" | "FAILED";
  userId?: string | null;
}

function insertOrder(db: DatabaseSync, fixture: OrderFixture) {
  db.prepare(
    `INSERT INTO orders
      (id, order_number, user_id, email, status, payment_status, payment_provider,
       currency, subtotal_cents, shipping_cents, tax_cents, total_cents,
       shipping_address_json, billing_address_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'MOCK', 'USD', ?, 0, 0, ?, '{}', NULL, ?, ?)`,
  ).run(
    fixture.id,
    `ATL-${fixture.id.toUpperCase()}`,
    fixture.userId ?? null,
    `${fixture.id}@example.com`,
    fixture.status ?? "PLACED",
    fixture.paymentStatus ?? "PAID",
    fixture.totalCents,
    fixture.totalCents,
    fixture.createdAt,
    fixture.createdAt,
  );
}

describe("administrator commerce metrics", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createDatabase(":memory:");
  });

  afterEach(() => {
    db.close();
  });

  it("counts only paid, non-cancelled orders within the rolling 30-day window", () => {
    const now = new Date("2026-06-08T12:00:00.000Z");
    insertOrder(db, { id: "recent", createdAt: "2026-06-07T12:00:00.000Z", totalCents: 10_000 });
    insertOrder(db, {
      id: "boundary",
      createdAt: "2026-05-09T12:00:00.000Z",
      totalCents: 20_000,
      status: "FULFILLED",
    });
    insertOrder(db, {
      id: "refunded",
      createdAt: "2026-06-06T12:00:00.000Z",
      totalCents: 30_000,
      paymentStatus: "REFUNDED",
    });
    insertOrder(db, {
      id: "cancelled",
      createdAt: "2026-06-05T12:00:00.000Z",
      totalCents: 40_000,
      status: "CANCELLED",
    });
    insertOrder(db, {
      id: "pending",
      createdAt: "2026-06-04T12:00:00.000Z",
      totalCents: 50_000,
      paymentStatus: "PENDING",
    });
    insertOrder(db, { id: "old", createdAt: "2026-05-09T11:59:59.000Z", totalCents: 60_000 });
    insertOrder(db, { id: "future", createdAt: "2026-06-08T12:00:01.000Z", totalCents: 70_000 });

    expect(getNetSalesSummary({ days: 30, now }, db)).toMatchObject({
      orderCount: 2,
      totalCents: 30_000,
      since: "2026-05-09T12:00:00.000Z",
      until: "2026-06-08T12:00:00.000Z",
    });
  });

  it("keeps full order count while excluding refunded and cancelled value from customer LTV", () => {
    const createdAt = "2026-06-01T12:00:00.000Z";
    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, role, locale, created_at, updated_at)
       VALUES ('customer-a', 'customer-a@example.com', 'Customer A', 'hash', 'CUSTOMER', 'en', ?, ?)`,
    ).run(createdAt, createdAt);

    insertOrder(db, { id: "paid", createdAt, totalCents: 10_000, userId: "customer-a" });
    insertOrder(db, {
      id: "delivered",
      createdAt,
      totalCents: 20_000,
      status: "FULFILLED",
      userId: "customer-a",
    });
    insertOrder(db, {
      id: "customer-refund",
      createdAt,
      totalCents: 30_000,
      paymentStatus: "REFUNDED",
      userId: "customer-a",
    });
    insertOrder(db, {
      id: "customer-cancel",
      createdAt,
      totalCents: 40_000,
      status: "CANCELLED",
      userId: "customer-a",
    });

    expect(listCustomerCommerceSummaries(db)).toEqual([
      { userId: "customer-a", orderCount: 4, netSpentCents: 30_000 },
    ]);
  });
});
