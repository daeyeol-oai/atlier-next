import { describe, expect, it } from "vitest";

import {
  DELEGATE_REASONING_EFFORT,
  OPENAI_MODELS,
  REALTIME_REASONING_EFFORT,
} from "@/lib/ai/models";
import { enforceAssistantRateLimit } from "@/lib/assistant/rate-limit";
import {
  assistantToolNames,
  getAssistantToolDefinition,
  getAssistantToolDefinitions,
} from "@/lib/assistant/tools";

const requiredToolNames = [
  "search_products",
  "get_product",
  "compare_products",
  "navigate_store",
  "set_store_locale",
  "get_cart",
  "set_cart_item",
  "clear_cart",
  "get_wishlist",
  "set_wishlist_item",
  "start_checkout",
  "place_mock_order",
  "get_account",
  "update_account",
  "list_orders",
  "get_order",
  "sign_out",
  "remember_preference",
  "recall_memories",
  "forget_preference",
  "delegate_complex_request",
  "generate_comparison_report",
  "create_invoice_pdf",
  "submit_site_improvement",
] as const;

describe("assistant runtime contract", () => {
  it("pins the requested Realtime, reasoning, and image generation models", () => {
    expect(OPENAI_MODELS).toEqual({
      realtime: "gpt-realtime-2",
      reasoning: "gpt-5.5",
      image: "gpt-image-2",
    });
    expect(REALTIME_REASONING_EFFORT).toBe("low");
    expect(DELEGATE_REASONING_EFFORT).toBe("medium");
  });

  it("exposes the complete storefront, commerce, memory, artifact, and admin tool surface", () => {
    expect(new Set(assistantToolNames)).toEqual(new Set(requiredToolNames));

    const publicRealtime = getAssistantToolDefinitions({
      profile: "realtime",
      role: "public",
    }).map((definition) => definition.name);
    const signedInRealtime = getAssistantToolDefinitions({
      profile: "realtime",
      role: "user",
    }).map((definition) => definition.name);
    const admin = getAssistantToolDefinitions({
      profile: "admin",
      role: "admin",
    }).map((definition) => definition.name);

    expect(publicRealtime).toEqual(
      expect.arrayContaining([
        "search_products",
        "set_cart_item",
        "start_checkout",
        "delegate_complex_request",
        "generate_comparison_report",
      ]),
    );
    expect(signedInRealtime).toEqual(
      expect.arrayContaining([
        "get_account",
        "list_orders",
        "remember_preference",
        "create_invoice_pdf",
      ]),
    );
    expect(admin).toContain("submit_site_improvement");
  });

  it.each([
    "clear_cart",
    "place_mock_order",
    "sign_out",
    "forget_preference",
  ] as const)("requires confirmation for %s", (toolName) => {
    expect(getAssistantToolDefinition(toolName).requiresConfirmation).toBe(true);
  });

  it("rate-limits repeated expensive assistant requests per principal", () => {
    const request = new Request("https://atlier.test/api/assistant/delegate", {
      headers: { "x-real-ip": "192.0.2.84" },
    });
    const options = { limit: 2, windowMs: 60_000 };

    expect(() =>
      enforceAssistantRateLimit(
        request,
        "delegate",
        "runtime-contract-user",
        options,
      ),
    ).not.toThrow();
    expect(() =>
      enforceAssistantRateLimit(
        request,
        "delegate",
        "runtime-contract-user",
        options,
      ),
    ).not.toThrow();
    expect(() =>
      enforceAssistantRateLimit(
        request,
        "delegate",
        "runtime-contract-user",
        options,
      ),
    ).toThrowError(
      expect.objectContaining({
        status: 429,
        message: "Too many assistant requests. Please try again in a few minutes.",
      }),
    );
  });
});
