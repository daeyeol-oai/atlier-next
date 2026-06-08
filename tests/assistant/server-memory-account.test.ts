import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { formatAssistantHistoryForDelegate } from "@/lib/assistant/delegate-context";
import { getAssistantMemories } from "@/lib/assistant/persistence";
import { createServerAssistantToolTransport } from "@/lib/assistant/server-tools";
import type {
  AssistantToolContext,
  AssistantToolTransport,
} from "@/lib/assistant/tools/contracts";
import type { NormalizedAssistantEvent } from "@/lib/assistant/history";
import { createDatabase } from "@/lib/db/client";
import type { SessionUser } from "@/lib/db/types";
import { createUser } from "@/lib/db/users";

describe("server assistant memory and account tools", () => {
  let db: DatabaseSync;
  let user: SessionUser;
  let transport: AssistantToolTransport;
  let context: AssistantToolContext;

  beforeEach(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    user = createUser(
      {
        email: "assistant-memory@example.com",
        name: "Memory Shopper",
        passwordHash: "test-password-hash",
      },
      db,
    );
    context = {
      conversationId: "conversation_memory_account",
      sessionId: "session_memory_account",
      userId: user.id,
      role: "user",
      locale: "en",
      cartItems: [],
      wishlistProductIds: [],
      currentPath: "/en/account",
      developerMode: false,
    };
    transport = createServerAssistantToolTransport({
      request: new Request("https://atlier.test/api/assistant/tools", {
        method: "POST",
      }),
      user,
      commerceIdentity: { userId: user.id },
      runDelegate: async () => ({
        mode: "demo",
        model: null,
        message: "unused",
        toolResults: [],
        artifacts: [],
      }),
    });
  });

  afterEach(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  function execute(name: string, arguments_: unknown, callId: string) {
    return transport({
      name,
      callId,
      arguments: arguments_,
      context,
    });
  }

  it("round-trips an updated phone number through get_account", async () => {
    const updated = await execute(
      "update_account",
      {
        firstName: null,
        lastName: null,
        phone: "+82 10-2345-6789",
        preferredLocale: null,
      },
      "call_update_account",
    );
    const account = await execute(
      "get_account",
      { locale: "en" },
      "call_get_account",
    );

    expect(updated).toMatchObject({
      ok: true,
      data: { account: { id: user.id, phone: "+82 10-2345-6789" } },
    });
    expect(account).toMatchObject({
      ok: true,
      data: { account: { id: user.id, phone: "+82 10-2345-6789" } },
    });
  });

  it("removes forgotten memory content from future delegate history only", async () => {
    const content = "Prefers vivid magenta velvet in every room.";
    const rememberArguments = {
      kind: "preference" as const,
      content,
      productIds: [],
    };
    const remembered = await execute(
      "remember_preference",
      rememberArguments,
      "call_remember",
    );
    const recalled = await execute(
      "recall_memories",
      { query: "magenta velvet", kinds: [], limit: 10 },
      "call_recall",
    );
    const memoryId = (
      remembered.data as { memory: { id: string } }
    ).memory.id;
    const forgotten = await execute(
      "forget_preference",
      { memoryId, confirm: true },
      "call_forget",
    );
    const occurredAt = "2026-06-08T09:00:00.000Z";
    const events = [
      {
        id: "message_unrelated",
        conversationId: context.conversationId,
        sequence: 0,
        occurredAt,
        kind: "message",
        role: "user",
        content: "Keep the room calm and uncluttered.",
        status: "completed",
        source: "realtime",
      },
      {
        id: "remember_call",
        conversationId: context.conversationId,
        sequence: 1,
        occurredAt,
        kind: "tool_call",
        role: "assistant",
        content: "remember_preference",
        name: "remember_preference",
        callId: "call_remember",
        arguments: rememberArguments,
        status: "completed",
        source: "realtime",
      },
      {
        id: "remember_result",
        conversationId: context.conversationId,
        sequence: 2,
        occurredAt,
        kind: "tool_result",
        role: "tool",
        content: "remember_preference",
        name: "remember_preference",
        callId: "call_remember",
        result: remembered,
        status: "completed",
        source: "realtime",
      },
      {
        id: "recall_result",
        conversationId: context.conversationId,
        sequence: 3,
        occurredAt,
        kind: "tool_result",
        role: "tool",
        content: "recall_memories",
        name: "recall_memories",
        callId: "call_recall",
        result: recalled,
        status: "completed",
        source: "realtime",
      },
    ] satisfies NormalizedAssistantEvent[];

    const formatted = formatAssistantHistoryForDelegate(
      events,
      getAssistantMemories(user.id),
    );

    expect(forgotten.ok).toBe(true);
    expect(getAssistantMemories(user.id)).toEqual([]);
    expect(JSON.stringify(events)).toContain(content);
    expect(formatted).toContain("Keep the room calm and uncluttered.");
    expect(formatted).toContain("DURABLE_MEMORY_CONTEXT_REDACTED");
    expect(formatted).not.toContain(content);
  });
});
