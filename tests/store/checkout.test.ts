import { describe, expect, it } from "vitest";

import {
  createMockOrder,
  validateCheckoutCustomer,
} from "@/lib/store/checkout";
import type { CheckoutCustomer } from "@/lib/store/types";

const customer: CheckoutCustomer = {
  email: "collector@example.com",
  firstName: "Avery",
  lastName: "Stone",
  address: "14 Gallery Lane",
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
};

describe("validateCheckoutCustomer", () => {
  it("accepts a complete shipping contact", () => {
    expect(() => validateCheckoutCustomer(customer)).not.toThrow();
  });

  it("rejects missing required fields and malformed email addresses", () => {
    expect(() =>
      validateCheckoutCustomer({ ...customer, city: "" }),
    ).toThrow("Missing checkout fields: city");
    expect(() =>
      validateCheckoutCustomer({ ...customer, email: "not-an-email" }),
    ).toThrow("A valid email address is required.");
  });
});

describe("createMockOrder", () => {
  it("creates a deterministic paid mock-card order when identifiers are supplied", () => {
    const order = createMockOrder({
      items: [{ productId: "prd_hida_chair", quantity: 1 }],
      customer,
      locale: "ko",
      now: new Date("2026-06-08T09:00:00.000Z"),
      orderId: "ATL-2026-TEST01",
    });

    expect(order).toMatchObject({
      id: "ATL-2026-TEST01",
      createdAt: "2026-06-08T09:00:00.000Z",
      status: "paid",
      paymentMethod: "mock_card",
      customer,
    });
    expect(order.quote.lines[0].product.name).toBe("히다 코드 체어");
  });

  it("does not create an order without a purchasable cart line", () => {
    expect(() =>
      createMockOrder({
        items: [{ productId: "missing-product", quantity: 1 }],
        customer,
      }),
    ).toThrow("Your cart is empty.");
  });
});
