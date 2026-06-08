import "server-only";

import {
  appendAgentEvent,
  createConversation,
  getConversation,
  getConversationTimeline,
  listMemories,
  upsertMemory,
  type AgentConversation,
} from "@/lib/db/agent";
import { getDb, withTransaction } from "@/lib/db/client";
import type { SessionUser } from "@/lib/db/types";
import type { AssistantToolEvent } from "./tools/contracts";
import {
  normalizedAssistantEventSchema,
  redactAssistantEvent,
  type NormalizedAssistantEvent,
} from "./history";
import { redactSensitiveValue } from "./redaction";

export class AssistantAccessError extends Error {
  readonly status = 404;
}

export function getOrCreateAssistantConversation(input: {
  requestedId?: string | null;
  cookieId?: string | null;
  user?: SessionUser | null;
  title?: string | null;
}): AgentConversation {
  const selectedId = input.requestedId || input.cookieId;
  if (selectedId) {
    const existing = getConversation(selectedId);
    if (existing && canAccessConversation(existing, input.user ?? null, input.cookieId)) {
      if (
        !existing.userId &&
        input.user &&
        input.cookieId === existing.id
      ) {
        return withTransaction((transaction) => {
          transaction
            .prepare(
              "UPDATE agent_conversations SET user_id = ?, updated_at = ? WHERE id = ? AND user_id IS NULL",
            )
            .run(input.user!.id, new Date().toISOString(), existing.id);
          const claimed = getConversation(existing.id, transaction);
          if (claimed?.userId !== input.user!.id) {
            throw new AssistantAccessError("Conversation not found.");
          }
          transaction
            .prepare(
              "UPDATE generated_documents SET user_id = ? WHERE conversation_id = ? AND user_id IS NULL",
            )
            .run(input.user!.id, existing.id);
          return claimed;
        }, getDb());
      }
      return existing;
    }
    if (input.requestedId) throw new AssistantAccessError("Conversation not found.");
  }

  return createConversation({
    userId: input.user?.id ?? null,
    channel: "REALTIME",
    title: input.title ?? "ATLIER Concierge",
  });
}

export function requireAssistantConversation(input: {
  conversationId: string;
  cookieId?: string | null;
  user?: SessionUser | null;
}) {
  const conversation = getConversation(input.conversationId);
  if (
    !conversation ||
    !canAccessConversation(conversation, input.user ?? null, input.cookieId)
  ) {
    throw new AssistantAccessError("Conversation not found.");
  }
  return conversation;
}

function canAccessConversation(
  conversation: AgentConversation,
  user: SessionUser | null,
  cookieId?: string | null,
) {
  if (user?.role === "ADMIN") return true;
  if (conversation.userId) return conversation.userId === user?.id;
  return cookieId === conversation.id;
}

function actorFor(event: NormalizedAssistantEvent) {
  if (event.role === "user") return "USER" as const;
  if (event.role === "assistant") return "ASSISTANT" as const;
  if (event.role === "tool") return "TOOL" as const;
  return "SYSTEM" as const;
}

export function appendNormalizedAssistantEvents(
  conversationId: string,
  events: NormalizedAssistantEvent[],
  options: {
    updateExisting?: boolean;
    maxTotalEvents?: number;
  } = {},
) {
  const updateExisting = options.updateExisting ?? true;
  const existingEvents = new Map(
    getConversationTimeline(conversationId, { limit: 2_000 }).flatMap((event) => {
      if (!event.payload || typeof event.payload !== "object") return [];
      const id = (event.payload as { id?: unknown }).id;
      return typeof id === "string" ? [[id, event] as const] : [];
    }),
  );
  const storedCount = options.maxTotalEvents
    ? (
        getDb()
          .prepare(
            "SELECT COUNT(*) AS count FROM agent_events WHERE conversation_id = ?",
          )
          .get(conversationId) as { count: number }
      ).count
    : 0;
  let remaining = options.maxTotalEvents
    ? Math.max(0, options.maxTotalEvents - storedCount)
    : Number.POSITIVE_INFINITY;

  const appended: NormalizedAssistantEvent[] = [];
  for (const candidate of events) {
    const event = normalizedAssistantEventSchema.parse(
      redactAssistantEvent(candidate),
    );
    const existing = existingEvents.get(event.id);
    if (existing) {
      if (!updateExisting) continue;
      getDb()
        .prepare(
          `UPDATE agent_events
           SET event_type = ?, actor = ?, payload_json = ?, tool_name = ?, tool_call_id = ?
           WHERE id = ? AND conversation_id = ?`,
        )
        .run(
          event.kind.toUpperCase(),
          actorFor(event),
          JSON.stringify(event),
          event.name ?? null,
          event.callId ?? null,
          existing.id,
          conversationId,
        );
      appended.push(event);
      continue;
    }
    if (remaining <= 0) break;
    appendAgentEvent({
      conversationId,
      eventType: event.kind.toUpperCase(),
      actor: actorFor(event),
      payload: event,
      toolName: event.name ?? null,
      toolCallId: event.callId ?? null,
    });
    remaining -= 1;
    existingEvents.set(event.id, {
      id: event.id,
      conversationId,
      sequence: event.sequence,
      eventType: event.kind.toUpperCase(),
      actor: actorFor(event),
      payload: event,
      toolName: event.name ?? null,
      toolCallId: event.callId ?? null,
      createdAt: event.occurredAt,
    });
    appended.push(event);
  }
  return appended;
}

export function getNormalizedAssistantEvents(conversationId: string) {
  return getConversationTimeline(conversationId, { limit: 2_000 }).map(
    (timelineEvent, sequence): NormalizedAssistantEvent => {
      const parsed = normalizedAssistantEventSchema.safeParse(timelineEvent.payload);
      if (parsed.success) return { ...parsed.data, sequence };

      const role =
        timelineEvent.actor === "USER"
          ? "user"
          : timelineEvent.actor === "ASSISTANT"
            ? "assistant"
            : timelineEvent.actor === "TOOL"
              ? "tool"
              : "system";
      return {
        id: timelineEvent.id,
        conversationId,
        sequence,
        occurredAt: timelineEvent.createdAt,
        kind: timelineEvent.actor === "TOOL" ? "tool_result" : "status",
        role,
        content:
          typeof timelineEvent.payload === "string"
            ? timelineEvent.payload
            : JSON.stringify(redactSensitiveValue(timelineEvent.payload)),
        name: timelineEvent.toolName ?? undefined,
        callId: timelineEvent.toolCallId ?? undefined,
        result: redactSensitiveValue(timelineEvent.payload),
        source: "application",
      };
    },
  );
}

export function appendAssistantToolEvent(
  conversationId: string,
  event: AssistantToolEvent,
) {
  const normalized: NormalizedAssistantEvent = {
    id: event.id,
    conversationId,
    sequence: getConversationTimeline(conversationId, { limit: 2_000 }).length,
    occurredAt: event.timestamp,
    kind:
      event.phase === "requested" || event.phase === "started"
        ? "tool_call"
        : "tool_result",
    role:
      event.phase === "requested" || event.phase === "started"
        ? "assistant"
        : "tool",
    content: event.toolName,
    name: event.toolName,
    callId: event.callId,
    arguments:
      event.arguments && typeof event.arguments === "object" && !Array.isArray(event.arguments)
        ? (event.arguments as Record<string, unknown>)
        : event.arguments === null
          ? undefined
          : { value: event.arguments },
    result: event.result ?? undefined,
    status: event.phase,
    source: "application",
    metadata: { runtime: event.runtime, durationMs: event.durationMs },
  };
  appendNormalizedAssistantEvents(conversationId, [normalized]);
  return normalized;
}

export function getAssistantMemories(userId: string) {
  return listMemories(userId, "SHOPPING").slice(0, 50).map((memory) => ({
    id: memory.id,
    scope: memory.scope,
    key: memory.key,
    value: redactSensitiveValue(memory.value),
    updatedAt: memory.updatedAt,
  }));
}

export function saveAssistantMemory(input: {
  userId: string;
  scope?: string;
  key: string;
  value: unknown;
}) {
  return upsertMemory({
    ...input,
    value: redactSensitiveValue(input.value),
  });
}

export function deleteAssistantMemory(userId: string, memoryId: string) {
  const result = getDb()
    .prepare("DELETE FROM agent_memories WHERE id = ? AND user_id = ?")
    .run(memoryId, userId);
  return result.changes > 0;
}
