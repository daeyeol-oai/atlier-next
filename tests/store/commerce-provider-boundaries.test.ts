import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const providerSource = readFileSync(
  fileURLToPath(
    new URL("../../src/components/store/commerce-provider.tsx", import.meta.url),
  ),
  "utf8",
);

describe("commerce provider identity boundaries", () => {
  it("does not persist cart, order, or customer data in browser storage", () => {
    expect(providerSource).not.toMatch(/atelier\.(?:cart|orders)\./);
    expect(providerSource).not.toContain("CART_STORAGE_KEY");
    expect(providerSource).not.toContain("ORDER_STORAGE_KEY");
    expect(providerSource).not.toMatch(
      /localStorage\.setItem\([^)]*(?:customer|email|address|order|cart)/i,
    );
  });

  it("clears account state on sign-out while preserving or merging guest wishlist state", () => {
    expect(providerSource).toMatch(
      /clearLocal: detail\?\.status === "signed-out"/,
    );
    expect(providerSource).toMatch(
      /fetch\("\/api\/wishlist\/merge"/,
    );
    expect(providerSource).toMatch(
      /catch \{\s*wishlistPersistenceRef\.current = "client";\s*commitWishlist\(localWishlist\)/,
    );
  });
});
