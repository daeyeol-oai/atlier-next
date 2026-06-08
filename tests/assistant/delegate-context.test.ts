import { describe, expect, it } from "vitest";

import {
  formatAssistantHistoryForDelegate,
  sanitizeAssistantEventsForDelegate,
} from "@/lib/assistant/delegate-context";
import type { NormalizedAssistantEvent } from "@/lib/assistant/history";

const conversationId = "conv_memory_privacy";
const forgottenContent = "Only recommend deep red velvet upholstery.";
const activeContent = "Prefers warm oak frames.";

function event(
  sequence: number,
  input: Partial<NormalizedAssistantEvent>,
): NormalizedAssistantEvent {
  return {
    id: `event_${sequence}`,
    conversationId,
    sequence,
    occurredAt: "2026-06-08T10:00:00.000Z",
    kind: "message",
    role: "user",
    content: "",
    source: "application",
    ...input,
  };
}

describe("delegated durable-memory context", () => {
  it("redacts forgotten remember calls and removes forgotten recall results", () => {
    const events = [
      event(0, {
        content: "Keep this ordinary conversation context.",
      }),
      event(1, {
        kind: "tool_call",
        role: "assistant",
        content: "remember_preference",
        name: "remember_preference",
        callId: "call_forgotten",
        arguments: {
          kind: "preference",
          content: forgottenContent,
          productIds: [],
        },
      }),
      event(2, {
        kind: "tool_result",
        role: "tool",
        content: "remember_preference",
        name: "remember_preference",
        callId: "call_forgotten",
        result: {
          ok: true,
          data: {
            memory: {
              id: "mem_forgotten",
              kind: "preference",
              content: forgottenContent,
              productIds: [],
            },
          },
        },
      }),
      event(3, {
        kind: "tool_call",
        role: "assistant",
        content: "remember_preference",
        name: "remember_preference",
        callId: "call_active",
        arguments: {
          kind: "preference",
          content: activeContent,
          productIds: [],
        },
      }),
      event(4, {
        kind: "tool_result",
        role: "tool",
        content: "remember_preference",
        name: "remember_preference",
        callId: "call_active",
        result: {
          ok: true,
          data: {
            memory: {
              id: "mem_active",
              kind: "preference",
              content: activeContent,
              productIds: [],
            },
          },
        },
      }),
      event(5, {
        kind: "tool_result",
        role: "tool",
        content: "recall_memories",
        name: "recall_memories",
        callId: "call_recall",
        result: {
          ok: true,
          data: {
            memories: [
              { id: "mem_forgotten", content: forgottenContent },
              { id: "mem_active", content: activeContent },
            ],
          },
        },
      }),
    ];
    const memories = [
      {
        id: "mem_active",
        scope: "SHOPPING",
        key: "preference:active",
        value: { kind: "preference", content: activeContent },
      },
    ];

    const sanitized = sanitizeAssistantEventsForDelegate(events, memories);
    const formatted = formatAssistantHistoryForDelegate(events, memories);

    expect(JSON.stringify(events)).toContain(forgottenContent);
    expect(JSON.stringify(sanitized)).not.toContain(forgottenContent);
    expect(JSON.stringify(sanitized)).toContain(activeContent);
    expect(formatted).not.toContain(forgottenContent);
    expect(formatted).toContain("Keep this ordinary conversation context.");
    expect(sanitized[2]?.result).toMatchObject({
      data: { memory: { id: "mem_forgotten", status: "forgotten" } },
    });
    expect(sanitized[5]?.result).toMatchObject({
      data: { memories: [{ id: "mem_active", content: activeContent }] },
    });
  });
});
