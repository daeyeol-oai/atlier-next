import { afterEach, describe, expect, it } from "vitest";

import { enforceAuthRateLimit, RequestValidationError } from "@/lib/auth/request";

function request(address: string) {
  return new Request("https://atlier.test/api/auth/login", {
    headers: { "x-forwarded-for": address },
  });
}

describe("authentication rate limits", () => {
  afterEach(() => {
    delete process.env.ATLIER_TRUST_PROXY;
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

  it("ignores spoofed forwarding addresses unless proxy trust is enabled", () => {
    enforceAuthRateLimit(request("198.51.100.1"), "signup", { limit: 1 });

    expect(() =>
      enforceAuthRateLimit(request("198.51.100.2"), "signup", { limit: 1 }),
    ).toThrowError(RequestValidationError);
  });

  it("uses forwarding addresses when an operator explicitly trusts the proxy", () => {
    process.env.ATLIER_TRUST_PROXY = "true";
    const suffix = crypto.randomUUID().slice(0, 8);

    expect(() =>
      enforceAuthRateLimit(request(`203.0.113.${suffix}.1`), "signup", {
        limit: 1,
      }),
    ).not.toThrow();
    expect(() =>
      enforceAuthRateLimit(request(`203.0.113.${suffix}.2`), "signup", {
        limit: 1,
      }),
    ).not.toThrow();
  });
});
