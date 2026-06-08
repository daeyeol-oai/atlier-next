import {
  formatAssistantHistoryForAgent,
  type NormalizedAssistantEvent,
} from "./history";

const MEMORY_CONTENT_REDACTED = "[DURABLE_MEMORY_CONTEXT_REDACTED]";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function memoryId(value: unknown) {
  const record = asRecord(value);
  return typeof record?.id === "string" ? record.id : null;
}

function activeMemoryIds(memories: unknown[]) {
  return new Set(
    memories.flatMap((memory) => {
      const id = memoryId(memory);
      return id ? [id] : [];
    }),
  );
}

function sanitizeRememberResult(
  result: unknown,
  activeIds: ReadonlySet<string>,
) {
  const root = asRecord(result);
  const data = asRecord(root?.data);
  const memory = asRecord(data?.memory);
  if (!root || !data || !memory) return result;

  const id = memoryId(memory);
  const sanitizedMemory = Object.fromEntries(
    Object.entries(memory).filter(([key]) => key !== "content"),
  );

  return {
    ...root,
    data: {
      ...data,
      memory: id && !activeIds.has(id)
        ? { id, status: "forgotten" }
        : {
            ...sanitizedMemory,
            content: MEMORY_CONTENT_REDACTED,
          },
    },
  };
}

function sanitizeRecallResult(
  result: unknown,
  activeIds: ReadonlySet<string>,
) {
  const root = asRecord(result);
  const data = asRecord(root?.data);
  if (!root || !data || !Array.isArray(data.memories)) return result;

  return {
    ...root,
    data: {
      ...data,
      memories: data.memories.filter((memory) => {
        const id = memoryId(memory);
        return Boolean(id && activeIds.has(id));
      }),
    },
  };
}

/**
 * Keeps the durable-memory projection sent to reasoning models aligned with the
 * current memory table without mutating the persisted conversation/audit log.
 */
export function sanitizeAssistantEventsForDelegate(
  events: NormalizedAssistantEvent[],
  memories: unknown[],
) {
  const activeIds = activeMemoryIds(memories);

  return events.map((event): NormalizedAssistantEvent => {
    if (event.name === "remember_preference") {
      if (event.kind === "tool_call") {
        return {
          ...event,
          arguments: event.arguments
            ? {
                ...event.arguments,
                content: MEMORY_CONTENT_REDACTED,
              }
            : event.arguments,
        };
      }
      if (event.kind === "tool_result") {
        return {
          ...event,
          result: sanitizeRememberResult(event.result, activeIds),
        };
      }
    }

    if (event.name === "recall_memories") {
      if (event.kind === "tool_call") {
        return {
          ...event,
          arguments: event.arguments
            ? {
                ...event.arguments,
                query:
                  event.arguments.query === null
                    ? null
                    : MEMORY_CONTENT_REDACTED,
              }
            : event.arguments,
        };
      }
      if (event.kind === "tool_result") {
        return {
          ...event,
          result: sanitizeRecallResult(event.result, activeIds),
        };
      }
    }

    return event;
  });
}

export function formatAssistantHistoryForDelegate(
  events: NormalizedAssistantEvent[],
  memories: unknown[],
  options: { maxCharacters?: number } = {},
) {
  return formatAssistantHistoryForAgent(
    sanitizeAssistantEventsForDelegate(events, memories),
    options,
  );
}
