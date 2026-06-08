import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const providerSource = readFileSync(
  fileURLToPath(
    new URL("../../src/components/store/commerce-provider.tsx", import.meta.url),
  ),
  "utf8",
);
const productActionsSource = readFileSync(
  fileURLToPath(
    new URL("../../src/components/store/product-actions.tsx", import.meta.url),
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

  it("serializes writes and reconciles optimistic cart state from server responses", () => {
    expect(providerSource).toContain("cartPersistenceRef.current.then");
    expect(providerSource).toContain("cartItemsFromServerPayload(await response.json())");
    expect(providerSource).toContain("commitItems(result.items)");
    expect(providerSource).toContain("fallbackItems: authoritativeItemsRef.current");
    expect(providerSource).not.toContain(
      "Optimistic state remains usable while the persistence layer recovers.",
    );
  });

  it("only announces a product addition after the server confirms a larger cart quantity", () => {
    expect(productActionsSource).toContain("const result = await addItem(product.id)");
    expect(productActionsSource).toMatch(
      /result\.persisted && persistedQuantity > quantityBefore/,
    );
    expect(productActionsSource).toContain("disabled={disabled}");
    expect(productActionsSource).toContain("copy.outOfStock");
    expect(productActionsSource.indexOf('new CustomEvent("atelier:commerce"')).toBeGreaterThan(
      productActionsSource.indexOf(
        "result.persisted && persistedQuantity > quantityBefore",
      ),
    );
  });
});
