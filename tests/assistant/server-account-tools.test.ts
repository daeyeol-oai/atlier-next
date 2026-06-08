import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { getAssistantMemories } from "@/lib/assistant/persistence";
import { createServerAssistantToolTransport } from "@/lib/assistant/server-tools";
import type { AssistantToolContext } from "@/lib/assistant/tools/contracts";
import { hashPassword } from "@/lib/auth/password";
import { createDatabase } from "@/lib/db/client";
import type { SessionUser } from "@/lib/db/types";
import { createUser } from "@/lib/db/users";

describe("assistant account tools", () => {
  let db: DatabaseSync;
  let user: SessionUser;
  let context: AssistantToolContext;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    user = createUser(
      {
        email: "assistant-account@example.com",
        name: "Avery Stone",
        passwordHash: hashPassword("AssistantAccount!2026"),
      },
      db,
    );
    context = {
      conversationId: "conv_account_tools",
      sessionId: "session_account_tools",
      userId: user.id,
      role: "user",
      locale: "en",
      cartItems: [],
      wishlistProductIds: [],
      currentPath: "/en/account",
      developerMode: false,
    };
  });

  beforeEach(() => {
    vi.stubEnv("OPENAI_DEMO_MODE", "1");
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("round-trips phone updates through get_account without exposing them as shopping memory", async () => {
    const transport = createServerAssistantToolTransport({
      request: new Request("https://atlier.test/api/assistant/tools"),
      user,
      commerceIdentity: { userId: user.id },
      runDelegate: async () => {
        throw new Error("Delegate should not run in this test.");
      },
    });

    const updated = await transport({
      name: "update_account",
      callId: "call_update_account_phone",
      arguments: {
        firstName: null,
        lastName: null,
        phone: "+1 212 555 0199",
        preferredLocale: null,
      },
      context,
    });
    const preserved = await transport({
      name: "update_account",
      callId: "call_keep_account_phone",
      arguments: {
        firstName: null,
        lastName: null,
        phone: null,
        preferredLocale: "ko",
      },
      context,
    });
    const retrieved = await transport({
      name: "get_account",
      callId: "call_get_account_phone",
      arguments: { locale: "ko" },
      context: { ...context, locale: "ko" },
    });

    expect(updated).toMatchObject({
      ok: true,
      data: { account: { phone: "+1 212 555 0199" } },
    });
    expect(preserved).toMatchObject({
      ok: true,
      data: {
        account: { phone: "+1 212 555 0199", locale: "ko" },
      },
    });
    expect(retrieved).toMatchObject({
      ok: true,
      data: {
        account: { phone: "+1 212 555 0199", locale: "ko" },
      },
    });
    expect(JSON.stringify(getAssistantMemories(user.id))).not.toContain(
      "+1 212 555 0199",
    );
  });
});
