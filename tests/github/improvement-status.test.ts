import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDatabase } from "@/lib/db/client";
import {
  createImprovementRequest,
  updateImprovementRequest,
} from "@/lib/db/improvements";
import { refreshImprovementRequest } from "@/lib/github/improvements";
import { serializeImprovementRequest } from "@/lib/github/response";

const SPEC = "## Implementation specification\n\nA reviewable implementation plan.";

function issueBody(spec = SPEC): string {
  return `Original request\n\n<!-- atlier:generated-spec:start -->\n${spec}\n<!-- atlier:generated-spec:end -->`;
}

describe("GitHub improvement triage status mapping", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    vi.stubEnv("GITHUB_REPOSITORY", "daeyeol-oai/atlier-next");
    vi.stubEnv("GITHUB_TOKEN", "test-github-token");
  });

  afterEach(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  async function refresh(labels: string[], body = issueBody()) {
    const request = createImprovementRequest(
      {
        prompt: "Make mobile material comparisons easier to understand.",
        idempotencyKey: `status-${crypto.randomUUID()}`,
      },
      db,
    );
    updateImprovementRequest(
      request.id,
      {
        status: "ISSUE_CREATED",
        githubIssueNumber: 42,
        githubIssueUrl: "https://github.com/daeyeol-oai/atlier-next/issues/42",
      },
      db,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            number: 42,
            html_url: "https://github.com/daeyeol-oai/atlier-next/issues/42",
            title: "Clarify mobile material comparison",
            body,
            labels: labels.map((name) => ({ name })),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    return refreshImprovementRequest(request.id);
  }

  it("keeps needs-input distinct from ready while retaining the generated spec", async () => {
    const refreshed = await refresh(["triage:ready", "triage:needs-input"]);

    expect(refreshed).toMatchObject({
      status: "DRAFT",
      title: "Clarify mobile material comparison",
      specMarkdown: SPEC,
      error: null,
    });
    expect(serializeImprovementRequest(refreshed!)).toMatchObject({
      status: "DRAFT",
      specTitle: null,
      spec: SPEC,
    });
  });

  it("marks only the explicit ready label as specification-ready", async () => {
    const ready = await refresh(["triage:ready"]);

    expect(ready).toMatchObject({
      status: "SPEC_READY",
      title: "Clarify mobile material comparison",
      specMarkdown: SPEC,
      error: null,
    });
    expect(serializeImprovementRequest(ready!)).toMatchObject({
      status: "SPEC_READY",
      specTitle: "Clarify mobile material comparison",
      spec: SPEC,
    });
  });

  it("does not infer readiness from a generated spec without a terminal label", async () => {
    const running = await refresh([]);

    expect(running).toMatchObject({
      status: "TRIAGING",
      specMarkdown: SPEC,
      error: null,
    });
  });

  it("gives failed triage precedence and preserves an actionable error", async () => {
    const failed = await refresh(["triage:failed", "triage:ready"]);

    expect(failed).toMatchObject({
      status: "FAILED",
      specMarkdown: SPEC,
      error:
        "Automated specification triage failed. Open the issue for retry details.",
    });
  });
});
