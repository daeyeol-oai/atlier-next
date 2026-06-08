import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const headerSource = readFileSync(
  fileURLToPath(
    new URL("../../src/components/store/site-header.tsx", import.meta.url),
  ),
  "utf8",
);

describe("store locale navigation", () => {
  it("preserves the active query without forcing static pages into a CSR bailout", () => {
    expect(headerSource).not.toContain("useSearchParams");
    expect(headerSource).toContain("window.location.search");
    expect(headerSource).toContain("handleLocaleNavigation");
  });
});
