import { describe, expect, it } from "vitest";

import { toAdminCustomers, toAdminOrder } from "@/components/admin/admin-adapters";
import {
  adminFulfillmentOrderStatus,
  adminFulfillmentStatuses,
} from "@/components/admin/admin-data";

describe("administrator commerce adapters", () => {
  it("offers exactly one persisted fulfillment label for each database status", () => {
    expect(adminFulfillmentStatuses).toEqual([
      "Unfulfilled",
      "Processing",
      "Delivered",
      "Cancelled",
    ]);
    expect(adminFulfillmentOrderStatus).toEqual({
      Unfulfilled: "PLACED",
      Processing: "PROCESSING",
      Delivered: "FULFILLED",
      Cancelled: "CANCELLED",
    });

    const base = {
      id: "order-id",
      orderNumber: "ATL-1001",
      userId: "customer-id",
      customerName: "Avery Stone",
      email: "avery@example.com",
      paymentStatus: "PAID" as const,
      totalCents: 10_000,
      createdAt: "2026-06-08T12:00:00.000Z",
    };
    expect(
      (["PLACED", "PROCESSING", "FULFILLED", "CANCELLED"] as const).map(
        (status) => toAdminOrder({ ...base, status }).fulfillment,
      ),
    ).toEqual(adminFulfillmentStatuses);
  });

  it("renders customer lifetime value from the net commerce summary", () => {
    const customers = toAdminCustomers(
      [
        {
          id: "customer-id",
          email: "avery@example.com",
          name: "Avery Stone",
          role: "CUSTOMER",
          locale: "en",
          createdAt: "2026-05-01T12:00:00.000Z",
        },
      ],
      [{ userId: "customer-id", orderCount: 4, netSpentCents: 30_000 }],
    );

    expect(customers[0]).toMatchObject({ orders: 4, spent: 300 });
  });
});
