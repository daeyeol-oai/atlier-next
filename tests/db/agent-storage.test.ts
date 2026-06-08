import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import {
  appendAgentEvent,
  createConversation,
  createGeneratedDocument,
  getConversationTimeline,
  getGeneratedDocument,
  listMemories,
  upsertMemory,
} from "@/lib/db/agent";
import { createDatabase } from "@/lib/db/client";
import { createUser } from "@/lib/db/users";

describe("agent persistence", () => {
  let db: DatabaseSync;
  let userId: string;

  beforeAll(() => {
    db = createDatabase(":memory:");
    userId = createUser(
      {
        email: "memory@example.com",
        name: "Memory Shopper",
        passwordHash: hashPassword("MemoryPass!2026"),
      },
      db,
    ).id;
  });

  afterAll(() => {
    db.close();
  });

  it("stores Realtime messages and tool activity in one conversation timeline", () => {
    const conversation = createConversation(
      { userId, channel: "REALTIME", title: "Dining chairs" },
      db,
    );
    appendAgentEvent(
      {
        conversationId: conversation.id,
        eventType: "message",
        actor: "USER",
        payload: { content: "Find two oak chairs" },
      },
      db,
    );
    appendAgentEvent(
      {
        conversationId: conversation.id,
        eventType: "tool_result",
        actor: "TOOL",
        toolName: "search_products",
        toolCallId: "call_1",
        payload: { productIds: ["prd_hida_chair"] },
      },
      db,
    );

    expect(getConversationTimeline(conversation.id, {}, db)).toMatchObject([
      {
        actor: "USER",
        eventType: "message",
        payload: { content: "Find two oak chairs" },
      },
      {
        actor: "TOOL",
        eventType: "tool_result",
        toolName: "search_products",
        toolCallId: "call_1",
        payload: { productIds: ["prd_hida_chair"] },
      },
    ]);
  });

  it("returns the newest bounded timeline in chronological order", () => {
    const conversation = createConversation(
      { userId, channel: "REALTIME", title: "Long-running project" },
      db,
    );
    const insert = db.prepare(
      `INSERT INTO agent_events
        (id, conversation_id, sequence, event_type, actor, payload_json, created_at)
       VALUES (?, ?, ?, 'message', 'USER', ?, ?)`,
    );
    const createdAt = "2026-06-08T09:00:00.000Z";

    db.exec("BEGIN");
    try {
      for (let sequence = 0; sequence < 2_005; sequence += 1) {
        insert.run(
          `event_${sequence}`,
          conversation.id,
          sequence,
          JSON.stringify({ sequence }),
          createdAt,
        );
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }

    const timeline = getConversationTimeline(
      conversation.id,
      { limit: 2_000 },
      db,
    );

    expect(timeline).toHaveLength(2_000);
    expect(timeline[0]).toMatchObject({
      sequence: 5,
      payload: { sequence: 5 },
    });
    expect(timeline.at(-1)).toMatchObject({
      sequence: 2_004,
      payload: { sequence: 2_004 },
    });
    expect(timeline.map((event) => event.sequence)).toEqual(
      [...timeline].map((event) => event.sequence).sort((a, b) => a - b),
    );
  });

  it("upserts durable memory instead of duplicating the same key", () => {
    const first = upsertMemory(
      {
        userId,
        key: "material_preference",
        value: { material: "oak" },
      },
      db,
    );
    const second = upsertMemory(
      {
        userId,
        key: "material_preference",
        value: { material: "smoked oak" },
      },
      db,
    );

    expect(second.id).toBe(first.id);
    expect(listMemories(userId, undefined, db)).toMatchObject([
      {
        key: "material_preference",
        value: { material: "smoked oak" },
      },
    ]);
  });

  it("round-trips generated PDF bytes and metadata", () => {
    const conversation = createConversation({ userId }, db);
    const bytes = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const document = createGeneratedDocument(
      {
        userId,
        conversationId: conversation.id,
        kind: "INVOICE",
        title: "Invoice ATL-2026-0001",
        filePath: "/api/artifacts/invoice-test",
        fileName: "atlier-invoice-ATL-2026-0001.pdf",
        mimeType: "application/pdf",
        bytes,
        metadata: { totalCents: 145_390, currency: "USD" },
      },
      db,
    );
    const stored = getGeneratedDocument(document.id, db);

    expect(stored).toMatchObject({
      id: document.id,
      fileName: "atlier-invoice-ATL-2026-0001.pdf",
      mimeType: "application/pdf",
      byteLength: bytes.byteLength,
      metadata: { totalCents: 145_390, currency: "USD" },
    });
    expect(stored?.bytes).toEqual(bytes);
  });
});
