import { describe, expect, it } from "vitest";

import {
  createCartQuote,
  FREE_SHIPPING_THRESHOLD_CENTS,
  MOCK_TAX_RATE,
  sanitizeCartItems,
  STANDARD_SHIPPING_CENTS,
} from "@/lib/store/cart";

describe("sanitizeCartItems", () => {
  it("merges duplicate lines, floors quantities, and caps each product at ten", () => {
    expect(
      sanitizeCartItems([
        { productId: "prd_hida_chair", quantity: 3.8 },
        { productId: "prd_hida_chair", quantity: 9 },
        { productId: "prd_kiso_sofa", quantity: -1 },
        { productId: "prd_disc_table", quantity: Number.NaN },
      ]),
    ).toEqual([{ productId: "prd_hida_chair", quantity: 10 }]);
  });
});

describe("createCartQuote", () => {
  it("calculates subtotal, shipping, tax, and total in cents", () => {
    const quote = createCartQuote(
      [{ productId: "prd_hida_chair", quantity: 1 }],
      "en",
    );

    expect(quote).toMatchObject({
      subtotalCents: 67_000,
      shippingCents: STANDARD_SHIPPING_CENTS,
      taxCents: Math.round(67_000 * MOCK_TAX_RATE),
      totalCents: 82_195,
      currency: "USD",
    });
    expect(quote.lines).toHaveLength(1);
    expect(quote.lines[0]).toMatchObject({
      quantity: 1,
      lineTotalCents: 67_000,
    });
  });

  it("waives shipping at or above the free-shipping threshold", () => {
    const quote = createCartQuote([
      { productId: "prd_hida_chair", quantity: 2 },
    ]);

    expect(quote.subtotalCents).toBeGreaterThanOrEqual(
      FREE_SHIPPING_THRESHOLD_CENTS,
    );
    expect(quote.shippingCents).toBe(0);
  });

  it("caps purchasable quantity to current stock and ignores missing products", () => {
    const quote = createCartQuote([
      { productId: "prd_tono_sideboard", quantity: 10 },
      { productId: "does-not-exist", quantity: 2 },
    ]);

    expect(quote.lines).toHaveLength(1);
    expect(quote.lines[0]).toMatchObject({
      quantity: 3,
      lineTotalCents: 954_000,
    });
  });

  it("returns a zero-valued quote for an empty cart", () => {
    expect(createCartQuote([])).toMatchObject({
      lines: [],
      subtotalCents: 0,
      shippingCents: 0,
      taxCents: 0,
      totalCents: 0,
    });
  });
});
