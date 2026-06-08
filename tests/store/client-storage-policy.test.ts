import { describe, expect, it } from "vitest";

import {
  GUEST_WISHLIST_STORAGE_KEY,
  sanitizeGuestWishlist,
} from "@/lib/store/client-storage";

describe("client commerce storage policy", () => {
  it("uses a guest-only key and retains product identifiers only", () => {
    expect(GUEST_WISHLIST_STORAGE_KEY).toBe("atelier.guest-wishlist.v1");
    expect(
      sanitizeGuestWishlist([
        "prd_disc_table",
        "prd_disc_table",
        "",
        { email: "private@example.com" },
        42,
      ]),
    ).toEqual(["prd_disc_table"]);
  });

  it("rejects malformed persisted values", () => {
    expect(sanitizeGuestWishlist({ customer: "private" })).toEqual([]);
    expect(sanitizeGuestWishlist(null)).toEqual([]);
  });
});
