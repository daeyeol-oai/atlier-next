import { z } from "zod";
import type { RealtimeItem } from "@openai/agents/realtime";
import { redactSensitiveText, redactSensitiveValue } from "./redaction";

export const assistantEventKindSchema = z.enum([
  "message",
  "tool_call",
  "tool_result",
  "approval",
  "handoff",
  "memory",
  "status",
]);

export const assistantEventRoleSchema = z.enum([
  "system",
  "user",
  "assistant",
  "tool",
]);

export const normalizedAssistantEventSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  sequence: z.number().int().nonnegative(),
  occurredAt: z.string().datetime(),
  kind: assistantEventKindSchema,
  role: assistantEventRoleSchema,
  content: z.string().default(""),
  name: z.string().min(1).optional(),
  callId: z.string().min(1).optional(),
  arguments: z.record(z.string(), z.unknown()).optional(),
  result: z.unknown().optional(),
  status: z.string().optional(),
  source: z.enum(["realtime", "gpt-5.5", "application", "demo"]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type NormalizedAssistantEvent = z.infer<
  typeof normalizedAssistantEventSchema
>;

export const MAX_ASSISTANT_HISTORY_BODY_BYTES = 256 * 1024;
export const MAX_ASSISTANT_HISTORY_EVENTS_PER_REQUEST = 80;
export const MAX_ASSISTANT_HISTORY_EVENTS_PER_CONVERSATION = 2_000;

const clientEventIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
const clientConversationIdSchema = z.string().trim().min(1).max(128);
const clientEventStatusSchema = z.string().trim().min(1).max(40).optional();
const clientToolNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9_]*$/);

function jsonByteLength(value: unknown) {
  try {
    return new TextEncoder().encode(JSON.stringify(value) ?? "").byteLength;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function boundedJson<TSchema extends z.ZodType>(
  schema: TSchema,
  maxBytes: number,
  label: string,
) {
  return schema.superRefine((value, context) => {
    if (jsonByteLength(value) > maxBytes) {
      context.addIssue({
        code: "custom",
        message: `${label} is too large.`,
      });
    }
  });
}

const clientEventBase = {
  id: clientEventIdSchema,
  conversationId: clientConversationIdSchema,
  occurredAt: z.string().datetime(),
  status: clientEventStatusSchema,
};

export const clientAssistantEventSchema = z.discriminatedUnion("kind", [
  z.object({
    ...clientEventBase,
    kind: z.literal("message"),
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(16_000),
  }),
  z.object({
    ...clientEventBase,
    kind: z.literal("tool_call"),
    name: clientToolNameSchema,
    callId: clientEventIdSchema,
    arguments: boundedJson(
      z.record(z.string().max(80), z.unknown()),
      24 * 1024,
      "Tool arguments",
    ).optional(),
  }),
  z.object({
    ...clientEventBase,
    kind: z.literal("tool_result"),
    name: clientToolNameSchema,
    callId: clientEventIdSchema,
    result: boundedJson(z.unknown(), 48 * 1024, "Tool result").optional(),
  }),
]);

export type ClientAssistantEvent = z.infer<typeof clientAssistantEventSchema>;

export const appendAssistantEventsSchema = z.object({
  conversationId: clientConversationIdSchema,
  events: z
    .array(clientAssistantEventSchema)
    .max(MAX_ASSISTANT_HISTORY_EVENTS_PER_REQUEST),
}).strict();

const REALTIME_CLIENT_ID_PREFIX = "realtime-client:";

function namespaceRealtimeClientId(id: string) {
  return id.startsWith(REALTIME_CLIENT_ID_PREFIX)
    ? id
    : `${REALTIME_CLIENT_ID_PREFIX}${id}`;
}

export function normalizeClientAssistantEvents(input: {
  conversationId: string;
  events: ClientAssistantEvent[];
  allowedToolNames: ReadonlySet<string>;
  occurredAt?: string;
}) {
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const normalized: NormalizedAssistantEvent[] = [];

  for (const event of input.events) {
    if (event.kind === "message") {
      normalized.push({
        id: namespaceRealtimeClientId(event.id),
        conversationId: input.conversationId,
        sequence: normalized.length,
        occurredAt,
        kind: "message",
        role: event.role,
        content: event.content,
        status: "completed",
        source: "realtime",
      });
      continue;
    }

    if (!input.allowedToolNames.has(event.name)) continue;
    const callId = namespaceRealtimeClientId(event.callId);
    normalized.push({
      id: namespaceRealtimeClientId(event.id),
      conversationId: input.conversationId,
      sequence: normalized.length,
      occurredAt,
      kind: event.kind,
      role: event.kind === "tool_call" ? "assistant" : "tool",
      content: event.name,
      name: event.name,
      callId,
      arguments: event.kind === "tool_call" ? event.arguments : undefined,
      result: event.kind === "tool_result" ? event.result : undefined,
      status: event.status ?? "completed",
      source: "realtime",
    });
  }

  return normalized;
}

function parseArguments(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Preserve invalid model output as text rather than dropping it.
  }
  return { raw: value };
}

function parseResult(value: string | null) {
  if (value === null) return undefined;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

function redactToolPersonalData(
  name: string | undefined,
  value: Record<string, unknown> | undefined,
) {
  const redacted = redactSensitiveValue(value) as
    | Record<string, unknown>
    | undefined;
  if (!redacted) return undefined;

  if (name === "place_mock_order" && redacted.customer) {
    const customer = redacted.customer as Record<string, unknown>;
    for (const key of [
      "email",
      "firstName",
      "lastName",
      "address",
      "apartment",
      "city",
      "region",
      "postalCode",
      "phone",
    ]) {
      if (key in customer && customer[key] !== null) {
        customer[key] = "[REDACTED_PERSONAL_DATA]";
      }
    }
  }
  if (name === "update_account" && "phone" in redacted) {
    redacted.phone = "[REDACTED_PERSONAL_DATA]";
  }
  return redacted;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function redactPersonalFields(
  value: Record<string, unknown> | undefined,
  fields: readonly string[],
) {
  if (!value) return;
  for (const field of fields) {
    if (field in value && value[field] !== null) {
      value[field] = "[REDACTED_PERSONAL_DATA]";
    }
  }
}

function redactToolResultPersonalData(
  name: string | undefined,
  value: unknown,
) {
  const redacted = redactSensitiveValue(value);
  const root = asRecord(redacted);
  const data = asRecord(root?.data);

  if (name === "get_account" || name === "update_account") {
    redactPersonalFields(asRecord(data?.account), [
      "name",
      "firstName",
      "lastName",
      "email",
      "phone",
    ]);
  }

  if (name === "get_order") {
    const order = asRecord(data?.order);
    redactPersonalFields(order, ["email", "phone", "customerName"]);
    for (const field of ["shippingAddress", "billingAddress", "customer"]) {
      redactPersonalFields(asRecord(order?.[field]), [
        "name",
        "firstName",
        "lastName",
        "email",
        "phone",
        "line1",
        "line2",
        "address",
        "apartment",
        "city",
        "region",
        "state",
        "postalCode",
        "zipCode",
        "country",
      ]);
    }
  }

  return redacted;
}

function messageText(item: Extract<RealtimeItem, { type: "message" }>) {
  return item.content
    .map((part) => {
      if ("text" in part) return part.text;
      if ("transcript" in part) return part.transcript ?? "";
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

export function normalizeRealtimeHistory(input: {
  conversationId: string;
  history: RealtimeItem[];
  occurredAt?: string;
}) {
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const events: NormalizedAssistantEvent[] = [];

  for (const item of input.history) {
    if (item.type === "message") {
      events.push({
        id: item.itemId,
        conversationId: input.conversationId,
        sequence: events.length,
        occurredAt,
        kind: "message",
        role: item.role,
        content: messageText(item),
        status: "status" in item ? item.status : "completed",
        source: "realtime",
      });
      continue;
    }

    if (item.type === "mcp_approval_request") {
      events.push({
        id: `${item.itemId}:approval`,
        conversationId: input.conversationId,
        sequence: events.length,
        occurredAt,
        kind: "approval",
        role: "assistant",
        content: item.name,
        name: item.name,
        callId: item.itemId,
        arguments: item.arguments,
        status:
          item.approved === true
            ? "approved"
            : item.approved === false
              ? "rejected"
              : "pending",
        source: "realtime",
        metadata: { serverLabel: item.serverLabel },
      });
      continue;
    }

    if (item.type === "function_call" || item.type === "mcp_call" || item.type === "mcp_tool_call") {
      events.push({
        id: `${item.itemId}:call`,
        conversationId: input.conversationId,
        sequence: events.length,
        occurredAt,
        kind: "tool_call",
        role: "assistant",
        content: item.name,
        name: item.name,
        callId: item.itemId,
        arguments: redactToolPersonalData(
          item.name,
          parseArguments(item.arguments),
        ),
        status: item.status,
        source: "realtime",
        metadata: { transportType: item.type },
      });

      if (item.output !== null) {
        events.push({
          id: `${item.itemId}:result`,
          conversationId: input.conversationId,
          sequence: events.length,
          occurredAt,
          kind: "tool_result",
          role: "tool",
          content: item.name,
          name: item.name,
          callId: item.itemId,
          result: redactToolResultPersonalData(
            item.name,
            parseResult(item.output),
          ),
          status: item.status,
          source: "realtime",
          metadata: { transportType: item.type },
        });
      }
      continue;
    }
  }

  return events;
}

function stableJson(value: unknown) {
  try {
    return JSON.stringify(redactSensitiveValue(value));
  } catch {
    return redactSensitiveText(String(value));
  }
}

export function formatAssistantHistoryForAgent(
  events: NormalizedAssistantEvent[],
  options: { maxCharacters?: number } = {},
) {
  const maxCharacters = options.maxCharacters ?? 60_000;
  const lines = [...events]
    .sort((a, b) => a.sequence - b.sequence)
    .map((event) => {
      const prefix = `[${event.sequence}] ${event.kind}/${event.role}`;
      if (event.kind === "tool_call") {
        return `${prefix} ${event.name ?? "tool"} ${stableJson(event.arguments ?? {})}`;
      }
      if (event.kind === "tool_result") {
        return `${prefix} ${event.name ?? "tool"} => ${stableJson(redactToolResultPersonalData(event.name, event.result))}`;
      }
      return `${prefix}: ${redactSensitiveText(event.content)}`;
    });

  const rendered = lines.join("\n");
  if (rendered.length <= maxCharacters) return rendered;
  return `[Earlier events compacted]\n${rendered.slice(-maxCharacters)}`;
}

export function redactAssistantEvent(
  event: NormalizedAssistantEvent,
): NormalizedAssistantEvent {
  return {
    ...event,
    content: redactSensitiveText(event.content),
    arguments: redactToolPersonalData(event.name, event.arguments),
    result: redactToolResultPersonalData(event.name, event.result),
    metadata: event.metadata
      ? (redactSensitiveValue(event.metadata) as Record<string, unknown>)
      : undefined,
  };
}

export function mergeAssistantEvents(
  current: NormalizedAssistantEvent[],
  incoming: NormalizedAssistantEvent[],
) {
  const byId = new Map(current.map((event) => [event.id, event]));
  for (const event of incoming) byId.set(event.id, event);
  return Array.from(byId.values())
    .sort((a, b) => a.sequence - b.sequence)
    .map((event, sequence) => ({ ...event, sequence }));
}
