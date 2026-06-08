import { describe, expect, it } from "vitest";

import {
  buildImprovementIssue,
  improvementRequestMarker,
} from "@/lib/github/improvements";
import {
  ImprovementValidationError,
  parseIdempotencyKey,
  parseImprovementInput,
} from "@/lib/validation/improvement";

describe("site improvement validation", () => {
  it("normalizes line endings and excessive blank lines", () => {
    expect(
      parseImprovementInput({
        prompt:
          "  Make mobile material filters easier to compare.  \r\n\r\n\r\n\r\nKeep selections visible.  ",
      }),
    ).toEqual({
      prompt:
        "Make mobile material filters easier to compare.\n\n\nKeep selections visible.",
    });
  });

  it.each([
    `Include this OpenAI key ${["sk", "proj", "1234567890abcdefghijklmnop"].join("-")}`,
    `Use GitHub token ${["ghp", "1234567890abcdefghijklmnopqrst"].join("_")}`,
    `Paste ${["-----BEGIN", "PRIVATE KEY-----"].join(" ")} into the issue`,
    `Deploy with access key ${["AKIA", "1234567890ABCDEF"].join("")}`,
  ])("rejects secrets before they reach GitHub: %s", (prompt) => {
    expect(() => parseImprovementInput({ prompt })).toThrowError(
      ImprovementValidationError,
    );
    try {
      parseImprovementInput({ prompt });
    } catch (error) {
      expect(error).toMatchObject({ code: "secret_detected", status: 400 });
    }
  });

  it("validates idempotency keys used to prevent duplicate issues", () => {
    expect(parseIdempotencyKey(" improvement:2026_0001 ")).toBe(
      "improvement:2026_0001",
    );
    expect(() => parseIdempotencyKey("short")).toThrowError(
      ImprovementValidationError,
    );
    expect(() => parseIdempotencyKey("invalid key with spaces")).toThrow();
  });
});

describe("GitHub improvement issue draft", () => {
  it("adds deterministic markers, triage labels, and a queued specification block", () => {
    const issue = buildImprovementIssue(
      "request:2026_0001",
      "Improve material comparison on mobile.",
    );

    expect(issue.labels).toEqual([
      "source:admin",
      "type:improvement",
      "triage:requested",
    ]);
    expect(issue.body).toContain(improvementRequestMarker("request:2026_0001"));
    expect(issue.body).toContain("<!-- atlier:generated-spec:start -->");
    expect(issue.body).toContain("_Specification triage is queued._");
    expect(issue.body).toContain("<!-- atlier:generated-spec:end -->");
  });

  it("escapes HTML and neutralizes mentions in quoted administrator input", () => {
    const issue = buildImprovementIssue(
      "request:2026_0002",
      "Ask @store-team to review <script>alert(1)</script> on mobile.",
    );

    expect(issue.body).not.toContain("<script>");
    expect(issue.body).not.toContain("@store-team");
    expect(issue.body).toContain("@\u200bstore-team");
    expect(issue.body).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("keeps generated issue titles within the configured editorial limit", () => {
    const issue = buildImprovementIssue(
      "request:2026_0003",
      "A".repeat(120),
    );

    expect(Array.from(issue.title)).toHaveLength(77);
    expect(issue.title.endsWith("…")).toBe(true);
  });
});
