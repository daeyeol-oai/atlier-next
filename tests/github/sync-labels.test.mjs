import { afterEach, describe, expect, it, vi } from "vitest";

import { labelDefinitions } from "../../scripts/github/label-definitions.mjs";
import { syncLabels } from "../../scripts/github/sync-labels.mjs";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("GitHub label synchronization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("tolerates a concurrent label create while syncing the remaining labels", async () => {
    vi.stubEnv("GITHUB_REPOSITORY", "daeyeol-oai/atlier-next");
    vi.stubEnv("GITHUB_TOKEN", "test-github-token");
    let createCount = 0;
    const fetchMock = vi.fn(async (input, init = {}) => {
      const url = String(input);
      const method = init.method || "GET";
      if (url.endsWith("/labels?per_page=100") && method === "GET") {
        return jsonResponse([]);
      }
      if (url.endsWith("/labels") && method === "POST") {
        createCount += 1;
        return createCount === 1
          ? jsonResponse({ message: "Validation Failed" }, 422)
          : jsonResponse({ name: JSON.parse(init.body).name }, 201);
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(syncLabels()).resolves.toBeUndefined();
    expect(createCount).toBe(labelDefinitions.length);
  });
});
