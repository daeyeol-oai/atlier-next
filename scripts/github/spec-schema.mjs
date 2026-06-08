const nonEmptyString = { type: "string", minLength: 1, maxLength: 1_200 };
const shortString = { type: "string", minLength: 1, maxLength: 240 };
const stringList = {
  type: "array",
  items: nonEmptyString,
  maxItems: 20,
};

export const issueSpecSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "title",
    "summary",
    "problem",
    "desiredOutcome",
    "userStories",
    "scope",
    "functionalRequirements",
    "nonFunctionalRequirements",
    "acceptanceCriteria",
    "impacts",
    "dependencies",
    "risks",
    "assumptions",
    "openQuestions",
    "testPlan",
    "type",
    "areas",
    "priority",
    "size",
    "needsInput",
    "confidence",
  ],
  properties: {
    title: shortString,
    summary: nonEmptyString,
    problem: nonEmptyString,
    desiredOutcome: nonEmptyString,
    userStories: stringList,
    scope: {
      type: "object",
      additionalProperties: false,
      required: ["in", "out"],
      properties: {
        in: stringList,
        out: stringList,
      },
    },
    functionalRequirements: {
      type: "array",
      minItems: 1,
      maxItems: 20,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "requirement"],
        properties: {
          id: { type: "string", pattern: "^FR-[0-9]+$" },
          requirement: nonEmptyString,
        },
      },
    },
    nonFunctionalRequirements: {
      type: "array",
      maxItems: 15,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "requirement"],
        properties: {
          id: { type: "string", pattern: "^NFR-[0-9]+$" },
          requirement: nonEmptyString,
        },
      },
    },
    acceptanceCriteria: {
      type: "array",
      minItems: 1,
      maxItems: 20,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "given", "when", "then"],
        properties: {
          id: { type: "string", pattern: "^AC-[0-9]+$" },
          given: nonEmptyString,
          when: nonEmptyString,
          then: nonEmptyString,
        },
      },
    },
    impacts: {
      type: "object",
      additionalProperties: false,
      required: ["ux", "accessibility", "localization", "api", "database", "authPrivacy", "telemetry"],
      properties: {
        ux: stringList,
        accessibility: stringList,
        localization: stringList,
        api: stringList,
        database: stringList,
        authPrivacy: stringList,
        telemetry: stringList,
      },
    },
    dependencies: stringList,
    risks: stringList,
    assumptions: stringList,
    openQuestions: stringList,
    testPlan: {
      type: "object",
      additionalProperties: false,
      required: ["unit", "integration", "e2e"],
      properties: {
        unit: stringList,
        integration: stringList,
        e2e: stringList,
      },
    },
    type: { type: "string", enum: ["improvement", "bug", "feature", "content"] },
    areas: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        type: "string",
        enum: ["storefront", "catalog", "checkout", "account", "admin", "assistant", "i18n", "platform"],
      },
    },
    priority: { type: "string", enum: ["p0", "p1", "p2", "p3"] },
    size: { type: "string", enum: ["xs", "s", "m", "l", "xl"] },
    needsInput: { type: "boolean" },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
};

export const allowedSpecLabels = {
  type: new Set(issueSpecSchema.properties.type.enum),
  areas: new Set(issueSpecSchema.properties.areas.items.enum),
  priority: new Set(issueSpecSchema.properties.priority.enum),
  size: new Set(issueSpecSchema.properties.size.enum),
};
