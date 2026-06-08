import { afterEach, describe, expect, it, vi } from "vitest";

import { labelDefinitions } from "../../scripts/github/label-definitions.mjs";
import { triageIssue } from "../../scripts/github/triage-issue.mjs";

const initialBody = `## Site improvement request

Original request from the admin.

<!-- atlier:generated-spec:start -->
_Specification triage is queued._
<!-- atlier:generated-spec:end -->`;

const concurrentNote = "Maintainer note: Preserve this concurrent edit.";
const latestBody = `${initialBody}\n\n${concurrentNote}`;

const generatedSpec = {
  title: "Improve mobile material comparison",
  summary: "Make material choices easier to compare on small screens.",
  problem: "Long localized labels make the current comparison hard to scan.",
  desiredOutcome: "Customers can compare materials without losing context.",
  userStories: ["As a customer, I can compare materials on a narrow screen."],
  scope: {
    in: ["Responsive material comparison layout"],
    out: ["Checkout redesign"],
  },
  functionalRequirements: [
    { id: "FR-1", requirement: "Keep selected materials visible while comparing." },
  ],
  nonFunctionalRequirements: [
    { id: "NFR-1", requirement: "Support keyboard navigation at 320 px." },
  ],
  acceptanceCriteria: [
    {
      id: "AC-1",
      given: "a 320 px viewport",
      when: "the customer compares two materials",
      then: "both names and selected states remain visible",
    },
  ],
  impacts: {
    ux: ["Improve scanability"],
    accessibility: ["Preserve focus order"],
    localization: ["Verify EN, KO, and ZH labels"],
    api: [],
    database: [],
    authPrivacy: [],
    telemetry: ["Track comparison completion"],
  },
  dependencies: [],
  risks: ["Long translations may wrap"],
  assumptions: ["Existing product data remains unchanged"],
  openQuestions: [],
  testPlan: {
    unit: ["Test responsive state helpers"],
    integration: ["Test localized comparison rendering"],
    e2e: ["Compare materials at 320 px"],
  },
  type: "improvement",
  areas: ["storefront", "i18n"],
  priority: "p2",
  size: "m",
  needsInput: false,
  confidence: 0.92,
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("GitHub issue triage workflow", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("merges the generated block into the latest issue body before patching", async () => {
    vi.stubEnv("GITHUB_REPOSITORY", "daeyeol-oai/atlier-next");
    vi.stubEnv("GITHUB_TOKEN", "test-github-token");
    vi.stubEnv("ISSUE_NUMBER", "42");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");

    let issueGetCount = 0;
    let patchedIssue;
    const fetchMock = vi.fn(async (input, init = {}) => {
      const url = String(input);
      const method = init.method || "GET";

      if (url.endsWith("/labels?per_page=100") && method === "GET") {
        return jsonResponse(
          labelDefinitions
            .filter(({ name }) => name !== "triage:running")
            .map(({ name }) => ({ name })),
        );
      }
      if (url === "https://api.github.com/repos/daeyeol-oai/atlier-next/labels" && method === "POST") {
        return jsonResponse({ message: "Validation Failed" }, 422);
      }
      if (url === "https://api.github.com/repos/daeyeol-oai/atlier-next/issues/42" && method === "GET") {
        issueGetCount += 1;
        return jsonResponse({
          number: 42,
          title: "Improve material comparison",
          body: issueGetCount === 1 ? initialBody : latestBody,
          labels: [{ name: "triage:requested" }, { name: "source:admin" }],
        });
      }
      if (url.endsWith("/issues/42/labels") && method === "POST") {
        return jsonResponse([]);
      }
      if (url === "https://api.openai.com/v1/responses" && method === "POST") {
        return jsonResponse({ output_text: JSON.stringify(generatedSpec) });
      }
      if (url === "https://api.github.com/repos/daeyeol-oai/atlier-next/issues/42" && method === "PATCH") {
        patchedIssue = JSON.parse(init.body);
        return jsonResponse({
          number: 42,
          title: patchedIssue.title,
          body: patchedIssue.body,
          labels: [
            { name: "triage:requested" },
            { name: "triage:running" },
            { name: "source:admin" },
          ],
        });
      }
      if (url.includes("/issues/42/labels/") && method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await triageIssue();

    expect(issueGetCount).toBe(2);
    expect(patchedIssue.title).toBe(generatedSpec.title);
    expect(patchedIssue.body).toContain("Original request from the admin.");
    expect(patchedIssue.body).toContain(concurrentNote);
    expect(patchedIssue.body).toContain("## Implementation specification");
    expect(patchedIssue.body).not.toContain("_Specification triage is queued._");
    expect(patchedIssue.body.match(new RegExp(concurrentNote, "g"))).toHaveLength(1);
  });

  it("marks the issue failed and leaves a retry comment when generation fails", async () => {
    vi.stubEnv("GITHUB_REPOSITORY", "daeyeol-oai/atlier-next");
    vi.stubEnv("GITHUB_TOKEN", "test-github-token");
    vi.stubEnv("ISSUE_NUMBER", "42");
    vi.stubEnv("OPENAI_API_KEY", "test-openai-key");

    const appliedLabels = [];
    let failureComment = "";
    const fetchMock = vi.fn(async (input, init = {}) => {
      const url = String(input);
      const method = init.method || "GET";

      if (url === "https://api.github.com/repos/daeyeol-oai/atlier-next/issues/42" && method === "GET") {
        return jsonResponse({
          number: 42,
          title: "Improve material comparison",
          body: initialBody,
          labels: [{ name: "triage:requested" }, { name: "source:admin" }],
        });
      }
      if (url.endsWith("/labels?per_page=100") && method === "GET") {
        return jsonResponse(labelDefinitions.map(({ name }) => ({ name })));
      }
      if (url.endsWith("/issues/42/labels") && method === "POST") {
        appliedLabels.push(...JSON.parse(init.body).labels);
        return jsonResponse([]);
      }
      if (url.includes("/issues/42/labels/") && method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url === "https://api.openai.com/v1/responses" && method === "POST") {
        return jsonResponse({ error: { message: "temporary failure" } }, 500);
      }
      if (url.endsWith("/issues/42/comments?per_page=100") && method === "GET") {
        return jsonResponse([]);
      }
      if (url.endsWith("/issues/42/comments") && method === "POST") {
        failureComment = JSON.parse(init.body).body;
        return jsonResponse({ id: 1, body: failureComment }, 201);
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(triageIssue()).rejects.toThrow(
      "OpenAI specification request failed with status 500.",
    );
    expect(appliedLabels).toContain("triage:running");
    expect(appliedLabels).toContain("triage:failed");
    expect(failureComment).toContain("atlier:triage-failure");
    expect(failureComment).toContain("retry");
  });
});
