import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as checkout } from "@/app/api/checkout/mock/route";
import { createDatabase } from "@/lib/db/client";
import { getCart } from "@/lib/db/commerce";
import { GUEST_CART_COOKIE } from "@/lib/store/server-identity";

const body = {
  items: [{ productId: "prd_hida_chair", quantity: 2 }],
  customer: {
    email: "guest@example.com",
    firstName: "Guest",
    lastName: "Collector",
    address: "14 Gallery Lane",
    city: "New York",
    region: "NY",
    postalCode: "10013",
    country: "US",
  },
  locale: "en",
  idempotencyKey: "guest-checkout-0001",
};

function request(cookie?: string) {
  return new Request("https://atlier.test/api/checkout/mock", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://atlier.test",
      ...(cookie ? { cookie: `${GUEST_CART_COOKIE}=${cookie}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("mock checkout idempotency", () => {
  let db: DatabaseSync;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("returns the original order and leaves the cart empty on a same-key retry", async () => {
    const firstResponse = await checkout(request());
    const firstPayload = await firstResponse.json();
    const setCookie = firstResponse.headers.get("set-cookie") ?? "";
    const guestToken = new RegExp(`${GUEST_CART_COOKIE}=([^;,]+)`).exec(
      setCookie,
    )?.[1];

    expect(firstResponse.status).toBe(200);
    expect(guestToken).toBeTruthy();

    const retryResponse = await checkout(request(guestToken));
    const retryPayload = await retryResponse.json();
    const orderCount = db.prepare("SELECT COUNT(*) AS count FROM orders").get() as {
      count: number;
    };

    expect(retryResponse.status).toBe(200);
    expect(retryPayload.storedOrder.id).toBe(firstPayload.storedOrder.id);
    expect(orderCount.count).toBe(1);
    expect(getCart({ guestToken }, "en", db).items).toEqual([]);
  });
});
