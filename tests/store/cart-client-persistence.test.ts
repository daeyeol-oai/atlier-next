import { describe, expect, it, vi } from "vitest";
import {
  cartItemsFromServerPayload,
  requestCartMutation,
} from "@/components/store/commerce-provider";

describe("client cart persistence", () => {
  it("uses the successful mutation response as the authoritative cart", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        cart: {
          items: [
            {
              productId: "chair-1",
              quantity: 2,
              name: "Server-owned presentation data is ignored here",
            },
          ],
        },
      }),
    );

    const result = await requestCartMutation({
      productId: "chair-1",
      quantity: 4,
      locale: "en",
      fallbackItems: [],
      fetcher,
    });

    expect(result).toEqual({
      persisted: true,
      authoritative: true,
      items: [{ productId: "chair-1", quantity: 2 }],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "/api/cart",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          productId: "chair-1",
          quantity: 4,
          locale: "en",
        }),
      }),
    );
  });

  it("reloads the cart after a rejected mutation instead of keeping optimistic state", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 409 }))
      .mockResolvedValueOnce(
        Response.json({
          cart: { items: [{ productId: "chair-1", quantity: 1 }] },
        }),
      );

    const result = await requestCartMutation({
      productId: "chair-1",
      quantity: 2,
      locale: "ko",
      fallbackItems: [{ productId: "chair-1", quantity: 2 }],
      fetcher,
    });

    expect(result).toEqual({
      persisted: false,
      authoritative: true,
      items: [{ productId: "chair-1", quantity: 1 }],
    });
    expect(fetcher).toHaveBeenNthCalledWith(2, "/api/cart?locale=ko", {
      cache: "no-store",
    });
  });

  it("falls back to the last confirmed cart when persistence and recovery both fail", async () => {
    const fallbackItems = [{ productId: "lamp-1", quantity: 1 }];
    const fetcher = vi.fn(async () => {
      throw new TypeError("network unavailable");
    });

    const result = await requestCartMutation({
      productId: "lamp-1",
      quantity: 2,
      locale: "zh",
      fallbackItems,
      fetcher,
    });

    expect(result).toEqual({
      persisted: false,
      authoritative: false,
      items: fallbackItems,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("rejects malformed or duplicate server cart lines", () => {
    expect(() => cartItemsFromServerPayload({ cart: { items: "invalid" } })).toThrow(
      "Cart response items are invalid.",
    );
    expect(() =>
      cartItemsFromServerPayload({
        cart: {
          items: [
            { productId: "chair-1", quantity: 1 },
            { productId: "chair-1", quantity: 2 },
          ],
        },
      }),
    ).toThrow("Cart response contains an invalid item.");
    expect(() =>
      cartItemsFromServerPayload({
        cart: { items: [{ productId: "chair-1", quantity: 0 }] },
      }),
    ).toThrow("Cart response contains an invalid item.");
  });
});
