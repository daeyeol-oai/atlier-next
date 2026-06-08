export const GENERATED_SPEC_START = "<!-- atlier:generated-spec:start -->";
export const GENERATED_SPEC_END = "<!-- atlier:generated-spec:end -->";

function safeInline(value) {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/([`*_\[\]!])/g, "\\$1")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/@(?=[A-Za-z0-9_-])/g, "@\u200b")
    .replace(/\s+/g, " ")
    .trim();
}

function renderList(items, empty = "None identified.") {
  if (!Array.isArray(items) || items.length === 0) return `- ${empty}`;
  return items.map((item) => `- ${safeInline(item)}`).join("\n");
}

function renderRequirements(items) {
  if (!Array.isArray(items) || items.length === 0) return "- None identified.";
  return items.map((item) => `- **${safeInline(item.id)}** ${safeInline(item.requirement)}`).join("\n");
}

const acceptanceFallbacks = {
  given: "the precondition is not specified",
  when: "the triggering action is not specified",
  then: "the expected outcome is not specified",
};

function acceptanceText(value) {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/^\s*[-*\u2022]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingKeyword(value, keyword) {
  const pattern = new RegExp(`^(?:${keyword}\\b\\s*(?:[:,.;\u2013\u2014-]\\s*)?)+`, "i");
  return value.replace(pattern, "").trim();
}

function cleanAcceptanceClause(value, keyword) {
  const clause = stripLeadingKeyword(acceptanceText(value), keyword)
    .replace(/[\s,;:.]+$/g, "")
    .trim();
  return clause || acceptanceFallbacks[keyword];
}

const clauseDivider = "(?:\\s*[,;.]\\s*|\\s+)";
const whenKeyword = "when\\b\\s*(?:[:,.;\u2013\u2014-]\\s*)?";
const thenKeyword = "then\\b\\s*(?:[:,.;\u2013\u2014-]\\s*)?";

function parseFullAcceptanceCriterion(value) {
  const text = acceptanceText(value);
  const match = text.match(
    new RegExp(
      `^given\\b\\s*(?:[:,.;\u2013\u2014-]\\s*)?(.+?)${clauseDivider}${whenKeyword}(.+?)${clauseDivider}${thenKeyword}(.+)$`,
      "i",
    ),
  );
  if (!match) return undefined;
  return {
    given: cleanAcceptanceClause(match[1], "given"),
    when: cleanAcceptanceClause(match[2], "when"),
    then: cleanAcceptanceClause(match[3], "then"),
  };
}

function parseGivenField(value) {
  const text = stripLeadingKeyword(acceptanceText(value), "given");
  const fullMatch = text.match(
    new RegExp(`^(.+?)${clauseDivider}${whenKeyword}(.+?)${clauseDivider}${thenKeyword}(.+)$`, "i"),
  );
  if (fullMatch) {
    return {
      given: cleanAcceptanceClause(fullMatch[1], "given"),
      when: cleanAcceptanceClause(fullMatch[2], "when"),
      then: cleanAcceptanceClause(fullMatch[3], "then"),
    };
  }

  const pairMatch = text.match(new RegExp(`^(.+?)${clauseDivider}${whenKeyword}(.+)$`, "i"));
  if (pairMatch) {
    return {
      given: cleanAcceptanceClause(pairMatch[1], "given"),
      when: cleanAcceptanceClause(pairMatch[2], "when"),
    };
  }

  return { given: cleanAcceptanceClause(text, "given") };
}

function parseWhenField(value) {
  const text = stripLeadingKeyword(acceptanceText(value), "when");
  const match = text.match(new RegExp(`^(.+?)${clauseDivider}${thenKeyword}(.+)$`, "i"));
  if (match) {
    return {
      when: cleanAcceptanceClause(match[1], "when"),
      then: cleanAcceptanceClause(match[2], "then"),
    };
  }
  return { when: cleanAcceptanceClause(text, "when") };
}

function normalizeAcceptanceCriterion(item) {
  for (const value of [item?.given, item?.when, item?.then]) {
    const fullCriterion = parseFullAcceptanceCriterion(value);
    if (fullCriterion) return fullCriterion;
  }

  const given = parseGivenField(item?.given);
  const when = parseWhenField(item?.when);
  return {
    given: given.given,
    when: given.when || when.when,
    then: given.then || when.then || cleanAcceptanceClause(item?.then, "then"),
  };
}

function renderAcceptanceCriteria(items) {
  if (!Array.isArray(items) || items.length === 0) return "- None identified.";
  return items
    .map((item) => {
      const criterion = normalizeAcceptanceCriterion(item);
      return `- **${safeInline(item.id)}** Given ${safeInline(criterion.given)}, when ${safeInline(criterion.when)}, then ${safeInline(criterion.then)}.`;
    })
    .join("\n");
}

function renderImpact(title, items) {
  return `**${title}**\n${renderList(items)}`;
}

export function renderSpec(spec) {
  const confidence = Number.isFinite(spec.confidence) ? `${Math.round(spec.confidence * 100)}%` : "Unknown";
  return `## Implementation specification

> Generated from the original request. Human review is required before implementation.

### ${safeInline(spec.title)}

${safeInline(spec.summary)}

**Classification:** \`type:${safeInline(spec.type)}\` · ${spec.areas
    .map((area) => `\`area:${safeInline(area)}\``)
    .join(" · ")} · \`priority:${safeInline(spec.priority)}\` · \`size:${safeInline(spec.size)}\`

**Confidence:** ${confidence}${spec.needsInput ? " · **Needs clarification**" : ""}

### Problem

${safeInline(spec.problem)}

### Desired outcome

${safeInline(spec.desiredOutcome)}

### User stories

${renderList(spec.userStories)}

### Scope

**In scope**
${renderList(spec.scope?.in)}

**Out of scope**
${renderList(spec.scope?.out)}

### Functional requirements

${renderRequirements(spec.functionalRequirements)}

### Non-functional requirements

${renderRequirements(spec.nonFunctionalRequirements)}

### Acceptance criteria

${renderAcceptanceCriteria(spec.acceptanceCriteria)}

### Cross-cutting impacts

${renderImpact("UX", spec.impacts?.ux)}

${renderImpact("Accessibility", spec.impacts?.accessibility)}

${renderImpact("Localization (EN / KO / ZH)", spec.impacts?.localization)}

${renderImpact("API", spec.impacts?.api)}

${renderImpact("Database", spec.impacts?.database)}

${renderImpact("Authentication and privacy", spec.impacts?.authPrivacy)}

${renderImpact("Telemetry", spec.impacts?.telemetry)}

### Dependencies

${renderList(spec.dependencies)}

### Risks

${renderList(spec.risks)}

### Assumptions

${renderList(spec.assumptions)}

### Open questions

${renderList(spec.openQuestions, "No blocking questions identified.")}

### Test plan

${renderImpact("Unit", spec.testPlan?.unit)}

${renderImpact("Integration", spec.testPlan?.integration)}

${renderImpact("End-to-end", spec.testPlan?.e2e)}`;
}

export function upsertManagedBlock(issueBody, renderedSpec) {
  const body = String(issueBody ?? "").trimEnd();
  const block = `${GENERATED_SPEC_START}\n${renderedSpec.trim()}\n${GENERATED_SPEC_END}`;
  const start = body.indexOf(GENERATED_SPEC_START);
  const end = body.indexOf(GENERATED_SPEC_END);
  if (start !== -1 && end !== -1 && end >= start) {
    return `${body.slice(0, start)}${block}${body.slice(end + GENERATED_SPEC_END.length)}`.trimEnd();
  }
  return `${body}\n\n${block}`.trim();
}
