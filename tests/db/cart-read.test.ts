import type { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";

import { createDatabase } from "@/lib/db/client";
import { getCartIfExists } from "@/lib/db/commerce";

describe("non-creating cart reads", () => {
  let db: DatabaseSync | null = null;

  afterEach(() => {
    db?.close();
    db = null;
  });

  it("returns null without inserting a guest cart", () => {
    db = createDatabase(":memory:");
    const before = db.prepare("SELECT COUNT(*) AS count FROM carts").get() as {
      count: number;
    };

    expect(getCartIfExists({ guestToken: "read-only-guest" }, "en", db)).toBeNull();

    const after = db.prepare("SELECT COUNT(*) AS count FROM carts").get() as {
      count: number;
    };
    expect(after.count).toBe(before.count);
  });
});
