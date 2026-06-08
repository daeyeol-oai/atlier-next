import { afterEach, describe, expect, it, vi } from "vitest";

import { isOpenAIDemoMode } from "@/lib/ai/openai";

describe("OpenAI demo mode", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("does not silently fall back to demo mode in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("OPENAI_DEMO_MODE", "0");

    expect(isOpenAIDemoMode()).toBe(false);
  });

  it("allows explicit demo mode in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("OPENAI_DEMO_MODE", "1");

    expect(isOpenAIDemoMode()).toBe(true);
  });

  it("keeps the keyless development fallback", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("OPENAI_DEMO_MODE", "0");

    expect(isOpenAIDemoMode()).toBe(true);
  });
});
