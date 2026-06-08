import { afterEach, describe, expect, it } from "vitest";

import {
  assertSameOrigin,
  RequestValidationError,
} from "@/lib/auth/request";

describe("same-origin request validation", () => {
  afterEach(() => {
    delete process.env.ATLIER_TRUST_PROXY;
  });

  it("accepts the public Host header when the framework URL uses an internal host", () => {
    const request = new Request("http://localhost:3000/api/assistant/session", {
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
      },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("accepts the public forwarded origin behind a trusted reverse proxy", () => {
    process.env.ATLIER_TRUST_PROXY = "true";
    const request = new Request("http://next:3000/api/admin/products", {
      headers: {
        host: "next:3000",
        origin: "https://shop.atlier.example",
        "x-forwarded-host": "shop.atlier.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("rejects an unrelated origin even when forwarded headers are present", () => {
    process.env.ATLIER_TRUST_PROXY = "true";
    const request = new Request("http://next:3000/api/admin/products", {
      headers: {
        host: "next:3000",
        origin: "https://malicious.example",
        "x-forwarded-host": "shop.atlier.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(() => assertSameOrigin(request)).toThrowError(
      new RequestValidationError("Cross-origin request rejected.", 403),
    );
  });

  it("does not trust forwarded host headers unless proxy trust is enabled", () => {
    const request = new Request("http://next:3000/api/admin/products", {
      headers: {
        host: "next:3000",
        origin: "https://malicious.example",
        "x-forwarded-host": "malicious.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(() => assertSameOrigin(request)).toThrowError(
      new RequestValidationError("Cross-origin request rejected.", 403),
    );
  });
});
