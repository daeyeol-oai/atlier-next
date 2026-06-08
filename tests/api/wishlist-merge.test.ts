import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { POST as mergeWishlist } from "@/app/api/wishlist/merge/route";
import { hashPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createDatabase } from "@/lib/db/client";
import { listWishlist, mergeWishlistItems } from "@/lib/db/commerce";
import { createUser } from "@/lib/db/users";

describe("guest wishlist merge", () => {
  let db: DatabaseSync;
  let token: string;
  let userId: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    const user = createUser(
      {
        email: "wishlist-merge@example.com",
        name: "Wishlist Merge",
        passwordHash: hashPassword("WishlistMerge!2026"),
      },
      db,
    );
    userId = user.id;
    token = createSession(user.id, {}, db).token;
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("adds published guest items without toggling existing account items", async () => {
    mergeWishlistItems(userId, ["prd_hida_chair"], db);
    const response = await mergeWishlist(
      new Request("https://atlier.test/api/wishlist/merge", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://atlier.test",
          cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
        },
        body: JSON.stringify({
          productIds: ["prd_hida_chair", "prd_nagi_lounge_chair", "missing-product"],
          locale: "en",
        }),
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.products.map((product: { id: string }) => product.id)).toEqual(
      expect.arrayContaining(["prd_hida_chair", "prd_nagi_lounge_chair"]),
    );
    expect(listWishlist(userId, "en", db)).toHaveLength(2);
  });

  it("requires an authenticated same-origin user", async () => {
    const anonymous = await mergeWishlist(
      new Request("https://atlier.test/api/wishlist/merge", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://atlier.test" },
        body: JSON.stringify({ productIds: ["prd_hida_chair"] }),
      }),
    );
    const crossOrigin = await mergeWishlist(
      new Request("https://atlier.test/api/wishlist/merge", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://malicious.example",
          cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
        },
        body: JSON.stringify({ productIds: ["prd_hida_chair"] }),
      }),
    );

    expect(anonymous.status).toBe(401);
    expect(crossOrigin.status).toBe(403);
  });
});
