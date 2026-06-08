import { describe, expect, it } from "vitest";

import { safeInternalRedirect } from "@/lib/auth/redirect";

describe("post-auth redirect validation", () => {
  it("allows internal paths with query and hash state", () => {
    expect(safeInternalRedirect("/admin?tab=products#review")).toBe(
      "/admin?tab=products#review",
    );
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/%5Cevil.example",
    "/admin\nhttps://evil.example",
  ])("rejects unsafe redirect %s", (value) => {
    expect(safeInternalRedirect(decodeURIComponent(value))).toBeUndefined();
  });
});
