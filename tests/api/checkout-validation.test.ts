import type { DatabaseSync } from "node:sqlite";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { POST as checkout } from "@/app/api/checkout/mock/route";
import { createDatabase } from "@/lib/db/client";
import { GUEST_CART_COOKIE } from "@/lib/store/server-identity";

const validBody = {
  items: [{ productId: "prd_hida_chair", quantity: 1 }],
  customer: {
    email: "checkout-guard@example.com",
    firstName: "Checkout",
    lastName: "Guard",
    address: "14 Gallery Lane",
    city: "New York",
    region: "NY",
    postalCode: "10013",
    country: "US",
  },
  locale: "en",
};

type CheckoutRateEntry = { count: number; resetAt: number };

function checkoutRateLimits() {
  return (
    globalThis as typeof globalThis & {
      __atlierCheckoutRateLimits?: Map<string, CheckoutRateEntry>;
    }
  ).__atlierCheckoutRateLimits as Map<string, CheckoutRateEntry>;
}

function request(
  body: unknown = validBody,
  options: { cookie?: string; idempotencyKey?: string; contentLength?: string } = {},
) {
  return new Request("https://atlier.test/api/checkout/mock", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://atlier.test",
      "idempotency-key": options.idempotencyKey ?? "checkout-guard-0001",
      ...(options.cookie ? { cookie: `${GUEST_CART_COOKIE}=${options.cookie}` } : {}),
      ...(options.contentLength ? { "content-length": options.contentLength } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("mock checkout request guards", () => {
  let db: DatabaseSync;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    checkoutRateLimits().clear();
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("requires the production feature flag", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_MOCK_PAYMENT", "false");

    const response = await checkout(request());

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ error: "Mock checkout is not enabled." });
  });

  it("rejects oversized or unbounded checkout input", async () => {
    const tooManyItems = Array.from({ length: 31 }, (_, index) => ({
      productId: `product_${index}`,
      quantity: 1,
    }));
    const invalidItemsResponse = await checkout(
      request({ ...validBody, items: tooManyItems }, { idempotencyKey: "checkout-guard-0002" }),
    );
    const oversizedResponse = await checkout(
      request(validBody, {
        idempotencyKey: "checkout-guard-0003",
        contentLength: String(24 * 1024 + 1),
      }),
    );

    expect(invalidItemsResponse.status).toBe(400);
    expect(oversizedResponse.status).toBe(413);
  });

  it("rate limits repeated order writes per commerce identity", async () => {
    const first = await checkout(
      request(validBody, { idempotencyKey: "checkout-rate-limit-0001" }),
    );
    const setCookie = first.headers.get("set-cookie") ?? "";
    const guestToken = new RegExp(`${GUEST_CART_COOKIE}=([^;,]+)`).exec(setCookie)?.[1];

    expect(first.status).toBe(200);
    expect(guestToken).toBeTruthy();

    for (let attempt = 0; attempt < 7; attempt += 1) {
      const retry = await checkout(
        request(validBody, {
          cookie: guestToken,
          idempotencyKey: "checkout-rate-limit-0001",
        }),
      );
      expect(retry.status).toBe(200);
    }

    const limited = await checkout(
      request(validBody, {
        cookie: guestToken,
        idempotencyKey: "checkout-rate-limit-0001",
      }),
    );
    expect(limited.status).toBe(429);
  });

  it("prunes expired checkout entries and bounds retained identities", async () => {
    const limits = checkoutRateLimits();
    const now = Date.now();
    for (let index = 0; index < 4_999; index += 1) {
      limits.set(`active:${index}`, { count: 1, resetAt: now + 60_000 });
    }
    for (let index = 0; index < 6; index += 1) {
      limits.set(`expired:${index}`, { count: 1, resetAt: now - 1 });
    }

    const response = await checkout(
      request(validBody, {
        cookie: `bounded-${crypto.randomUUID()}`,
        idempotencyKey: `checkout-bounded-${crypto.randomUUID()}`,
      }),
    );

    expect(response.status).toBe(200);
    expect(Array.from(limits.keys()).some((key) => key.startsWith("expired:"))).toBe(false);
    expect(limits.size).toBe(5_000);
  });

  it("rejects a new checkout identity at capacity without evicting active entries", async () => {
    const limits = checkoutRateLimits();
    const now = Date.now();
    const sentinel = "active:sentinel";
    limits.set(sentinel, { count: 1, resetAt: now + 60_000 });
    for (let index = 1; index < 5_000; index += 1) {
      limits.set(`active:${index}`, { count: 1, resetAt: now + 60_000 });
    }

    const response = await checkout(
      request(validBody, {
        cookie: `capacity-${crypto.randomUUID()}`,
        idempotencyKey: `checkout-capacity-${crypto.randomUUID()}`,
      }),
    );

    expect(response.status).toBe(429);
    expect(limits.size).toBe(5_000);
    expect(limits.has(sentinel)).toBe(true);
  });
});
