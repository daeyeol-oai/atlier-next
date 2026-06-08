import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const checkoutSource = readFileSync(
  fileURLToPath(
    new URL(
      "../../src/components/store/checkout-page-client.tsx",
      import.meta.url,
    ),
  ),
  "utf8",
);

describe("mock checkout payment boundaries", () => {
  it("never asks the browser to collect card credentials", () => {
    expect(checkoutSource).not.toMatch(/autoComplete="cc-/);
    expect(checkoutSource).not.toMatch(/name="(?:cardNumber|expiry|securityCode)"/);
    expect(checkoutSource).toContain("qm-demo-payment");
  });
});
