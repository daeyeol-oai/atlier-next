import { describe, expect, it } from "vitest";

import {
  GENERATED_SPEC_END,
  GENERATED_SPEC_START,
  renderSpec,
  upsertManagedBlock,
} from "../../scripts/github/render-spec.mjs";

const spec = {
  title: "Compare finishes on mobile",
  summary: "Give customers a clear, compact material comparison.",
  problem: "Finish details are hard to compare on smaller screens.",
  desiredOutcome: "Customers can compare two finishes without losing context.",
  userStories: ["As a shopper, I can compare finishes side by side."],
  scope: {
    in: ["Responsive comparison UI"],
    out: ["New product photography"],
  },
  functionalRequirements: [
    { id: "FR-1", requirement: "Open a comparison from the product page." },
  ],
  nonFunctionalRequirements: [
    { id: "NFR-1", requirement: "Remain keyboard navigable." },
  ],
  acceptanceCriteria: [
    {
      id: "AC-1",
      given: "two finishes are available",
      when: "the shopper opens compare",
      then: "both finish details remain visible",
    },
  ],
  impacts: {
    ux: ["Adds a compact comparison sheet"],
    accessibility: ["Focus returns to the trigger"],
    localization: ["Supports EN, KO, and ZH"],
    api: [],
    database: [],
    authPrivacy: [],
    telemetry: ["Records comparison opened"],
  },
  dependencies: [],
  risks: ["Dense content on narrow screens"],
  assumptions: ["Product finish data is already localized"],
  openQuestions: [],
  testPlan: {
    unit: ["Render localized finish values"],
    integration: ["Open compare from product details"],
    e2e: ["Compare using keyboard at 320px"],
  },
  type: "improvement",
  areas: ["storefront", "i18n"],
  priority: "p2",
  size: "m",
  needsInput: true,
  confidence: 0.864,
};

describe("renderSpec", () => {
  it("renders classification, requirements, acceptance criteria, and test plans", () => {
    const markdown = renderSpec(spec);

    expect(markdown).toContain("### Compare finishes on mobile");
    expect(markdown).toContain("`type:improvement`");
    expect(markdown).toContain("`area:storefront`");
    expect(markdown).toContain("**Confidence:** 86% · **Needs clarification**");
    expect(markdown).toContain("**FR-1** Open a comparison from the product page.");
    expect(markdown).toContain(
      "**AC-1** Given two finishes are available, when the shopper opens compare, then both finish details remain visible.",
    );
    expect(markdown).toContain("**End-to-end**\n- Compare using keyboard at 320px");
  });

  it("neutralizes HTML and direct mentions from generated inline content", () => {
    const markdown = renderSpec({
      ...spec,
      title: "Notify @maintainer <script>alert(1)</script>",
    });

    expect(markdown).not.toContain("<script>");
    expect(markdown).not.toContain("@maintainer");
    expect(markdown).toContain("@\u200bmaintainer");
    expect(markdown).toContain("&lt;script&gt;");
  });
});

describe("upsertManagedBlock", () => {
  it("appends a generated block to an untriaged issue", () => {
    const result = upsertManagedBlock("Original request", "## Specification\nReady");

    expect(result).toBe(
      `Original request\n\n${GENERATED_SPEC_START}\n## Specification\nReady\n${GENERATED_SPEC_END}`,
    );
  });

  it("replaces the managed block without duplicating surrounding issue content", () => {
    const initial = `Original request\n\n${GENERATED_SPEC_START}\nOld spec\n${GENERATED_SPEC_END}\n\nMaintainer note`;
    const result = upsertManagedBlock(initial, "New spec");

    expect(result).toContain("Original request");
    expect(result).toContain("Maintainer note");
    expect(result).toContain("New spec");
    expect(result).not.toContain("Old spec");
    expect(result.match(new RegExp(GENERATED_SPEC_START, "g"))).toHaveLength(1);
    expect(result.match(new RegExp(GENERATED_SPEC_END, "g"))).toHaveLength(1);
  });
});
