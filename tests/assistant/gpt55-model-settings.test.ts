import { describe, expect, it } from "vitest";

import { PRIVATE_REASONING_MODEL_SETTINGS } from "@/lib/ai/models";

describe("private GPT-5.5 reasoning settings", () => {
  it("returns encrypted reasoning items for multi-turn tool runs", () => {
    expect(PRIVATE_REASONING_MODEL_SETTINGS).toEqual({
      store: false,
      providerData: {
        include: ["reasoning.encrypted_content"],
      },
    });
  });
});
