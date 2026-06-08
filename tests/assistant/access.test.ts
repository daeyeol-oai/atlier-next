import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createAssistantConversationCookie,
  verifyAssistantConversationCookie,
} from "@/lib/assistant/access";

describe("assistant conversation cookie secret", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects short production secrets", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ASSISTANT_SECRET", "too-short");
    vi.stubEnv("AUTH_SECRET", "");

    expect(() => createAssistantConversationCookie("conversation-1")).toThrow(
      /at least 32 characters/i,
    );
  });

  it("accepts a strong AUTH_SECRET fallback in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ASSISTANT_SECRET", "");
    vi.stubEnv("AUTH_SECRET", "a".repeat(32));

    const cookie = createAssistantConversationCookie("conversation-2");

    expect(verifyAssistantConversationCookie(cookie)).toBe("conversation-2");
  });
});
