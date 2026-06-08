import { afterEach, describe, expect, it } from "vitest";

import { enforceAuthRateLimit, RequestValidationError } from "@/lib/auth/request";

type RateLimitEntry = { count: number; resetAt: number };

function rateLimits() {
  return (
    globalThis as typeof globalThis & {
      __atlierAuthRateLimits?: Map<string, RateLimitEntry>;
    }
  ).__atlierAuthRateLimits as Map<string, RateLimitEntry>;
}

function request(address: string) {
  return new Request("https://atlier.test/api/auth/login", {
    headers: { "x-forwarded-for": address },
  });
}

describe("authentication rate limits", () => {
  afterEach(() => {
    delete process.env.ATLIER_TRUST_PROXY;
    rateLimits().clear();
  });

  it("keeps a principal limit even when forwarded addresses change", () => {
    const principal = `rate-${crypto.randomUUID()}@example.com`;

    enforceAuthRateLimit(request("203.0.113.1"), "login", {
      limit: 2,
      principal,
    });
    enforceAuthRateLimit(request("203.0.113.2"), "login", {
      limit: 2,
      principal,
    });

    expect(() =>
      enforceAuthRateLimit(request("203.0.113.3"), "login", {
        limit: 2,
        principal,
      }),
    ).toThrowError(RequestValidationError);
  });

  it("does not create a site-wide address bucket when proxy trust is disabled", () => {
    const firstPrincipal = `first-${crypto.randomUUID()}@example.com`;
    const secondPrincipal = `second-${crypto.randomUUID()}@example.com`;

    enforceAuthRateLimit(request("198.51.100.1"), "signup", {
      limit: 1,
      principal: firstPrincipal,
    });

    expect(() =>
      enforceAuthRateLimit(request("198.51.100.2"), "signup", {
        limit: 1,
        principal: secondPrincipal,
      }),
    ).not.toThrow();
    expect(() =>
      enforceAuthRateLimit(request("198.51.100.3"), "signup", {
        limit: 1,
        principal: firstPrincipal,
      }),
    ).toThrowError(RequestValidationError);
  });

  it("uses forwarding addresses when an operator explicitly trusts the proxy", () => {
    process.env.ATLIER_TRUST_PROXY = "true";

    expect(() =>
      enforceAuthRateLimit(request("203.0.113.11"), "signup", {
        limit: 1,
      }),
    ).not.toThrow();
    expect(() =>
      enforceAuthRateLimit(request("203.0.113.12"), "signup", {
        limit: 1,
      }),
    ).not.toThrow();
    expect(() =>
      enforceAuthRateLimit(request("203.0.113.11"), "signup", {
        limit: 1,
      }),
    ).toThrowError(RequestValidationError);
  });

  it("ignores malformed forwarding addresses even behind a trusted proxy", () => {
    process.env.ATLIER_TRUST_PROXY = "true";

    enforceAuthRateLimit(request("not-an-ip"), "signup", { limit: 1 });

    expect(() =>
      enforceAuthRateLimit(request("still-not-an-ip"), "signup", { limit: 1 }),
    ).not.toThrow();
    expect(rateLimits()).toHaveLength(0);
  });

  it("prunes expired entries before admitting a new identity", () => {
    const limits = rateLimits();
    const now = Date.now();
    for (let index = 0; index < 4_999; index += 1) {
      limits.set(`active:${index}`, { count: 1, resetAt: now + 60_000 });
    }
    limits.set("expired", { count: 1, resetAt: now - 1 });

    enforceAuthRateLimit(request("198.51.100.10"), "login", {
      principal: `bounded-${crypto.randomUUID()}@example.com`,
    });

    expect(limits.has("expired")).toBe(false);
    expect(limits.size).toBe(5_000);
  });

  it("rejects new identities at capacity without evicting active limits", () => {
    const limits = rateLimits();
    const now = Date.now();
    const sentinel = "active:sentinel";
    limits.set(sentinel, { count: 1, resetAt: now + 60_000 });
    for (let index = 1; index < 5_000; index += 1) {
      limits.set(`active:${index}`, { count: 1, resetAt: now + 60_000 });
    }

    expect(() =>
      enforceAuthRateLimit(request("198.51.100.10"), "login", {
        principal: `capacity-${crypto.randomUUID()}@example.com`,
      }),
    ).toThrowError(RequestValidationError);
    expect(limits.size).toBe(5_000);
    expect(limits.has(sentinel)).toBe(true);
  });
});
