import { describe, expect, it } from "vitest";

import {
  assistantToolNames,
  bindAssistantToolRequestAuth,
  createAssistantToolExecutor,
  createAgentFunctionTools,
  createDemoAssistantToolTransport,
  createInMemoryAssistantClientEnvironment,
  getAssistantToolDefinitions,
  getOpenAIFunctionToolDefinitions,
  normalizeAssistantToolRole,
  redactAssistantToolArguments,
  type AssistantToolContext,
} from "@/lib/assistant/tools";

function assertStrictObjectSchemas(value: unknown, path = "parameters") {
  if (!value || typeof value !== "object") return;
  const schema = value as Record<string, unknown>;

  if (schema.type === "object") {
    const properties = (schema.properties ?? {}) as Record<string, unknown>;
    expect(schema.additionalProperties, path).toBe(false);
    expect(new Set((schema.required ?? []) as string[]), path).toEqual(
      new Set(Object.keys(properties)),
    );
  }

  for (const [key, child] of Object.entries(schema)) {
    if (key === "description" || key === "default") continue;
    if (Array.isArray(child)) {
      child.forEach((item, index) =>
        assertStrictObjectSchemas(item, `${path}.${key}[${index}]`),
      );
    } else {
      assertStrictObjectSchemas(child, `${path}.${key}`);
    }
  }
}

const context: AssistantToolContext = {
  conversationId: "conv_test",
  sessionId: "session_test",
  userId: "usr_test",
  role: "user",
  locale: "en",
  cartItems: [{ productId: "prd_hida_chair", quantity: 1 }],
  wishlistProductIds: [],
  currentPath: "/en",
  developerMode: true,
};

describe("assistant tool registry", () => {
  it("keeps every exported OpenAI function schema strict-compatible", () => {
    const definitions = getOpenAIFunctionToolDefinitions({
      profile: "admin",
      role: "admin",
    });

    expect(definitions.length).toBeGreaterThan(0);
    for (const definition of definitions) {
      expect(definition.type).toBe("function");
      expect(definition.strict).toBe(true);
      assertStrictObjectSchemas(definition.parameters, definition.name);
    }
  });

  it("filters tools by role, profile, runtime, and deferred status", () => {
    const publicRealtime = getAssistantToolDefinitions({
      profile: "realtime",
      role: "public",
    }).map((tool) => tool.name);
    const userRealtimeCore = getAssistantToolDefinitions({
      profile: "realtime",
      role: "user",
      includeDeferred: false,
    }).map((tool) => tool.name);
    const adminTools = getAssistantToolDefinitions({
      profile: "admin",
      role: "admin",
    }).map((tool) => tool.name);

    expect(publicRealtime).toContain("search_products");
    expect(publicRealtime).toContain("delegate_complex_request");
    expect(publicRealtime).not.toContain("get_account");
    expect(publicRealtime).not.toContain("submit_site_improvement");
    expect(userRealtimeCore).toContain("remember_preference");
    expect(userRealtimeCore).not.toContain("forget_preference");
    expect(adminTools).toContain("submit_site_improvement");
  });

  it("registers every tool name exactly once", () => {
    expect(new Set(assistantToolNames).size).toBe(assistantToolNames.length);
  });

  it("maps database roles to assistant authorization roles", () => {
    expect(normalizeAssistantToolRole(null)).toBe("public");
    expect(normalizeAssistantToolRole("CUSTOMER")).toBe("user");
    expect(normalizeAssistantToolRole("ADMIN")).toBe("admin");
  });

  it("overrides spoofed browser authorization with the trusted session", () => {
    const rebound = bindAssistantToolRequestAuth(
      {
        name: "submit_site_improvement",
        callId: "call_auth",
        arguments: {},
        context: { ...context, userId: "spoofed", role: "admin" },
      },
      { id: "usr_real", role: "CUSTOMER" },
    );

    expect(rebound.context.userId).toBe("usr_real");
    expect(rebound.context.role).toBe("user");
  });

  it("does not hide deferred Responses tools unless tool search is enabled", () => {
    const executor = async () => ({
      ok: true as const,
      toolName: "test",
      callId: "test",
      mode: "demo" as const,
      message: "ok",
      data: null,
      error: null,
    });
    const ordinary = createAgentFunctionTools({
      executor,
      profile: "delegate",
      role: "admin",
    });
    const searchable = createAgentFunctionTools({
      executor,
      profile: "delegate",
      role: "admin",
      enableResponsesToolSearch: true,
    });

    expect(ordinary.find((tool) => tool.name === "get_order")?.deferLoading).toBe(
      false,
    );
    expect(
      searchable.find((tool) => tool.name === "get_order")?.deferLoading,
    ).toBe(true);
  });
});

describe("client tool execution", () => {
  it("searches products and mutates cart state through the environment", async () => {
    const client = createInMemoryAssistantClientEnvironment();
    const execute = createAssistantToolExecutor({
      mode: "demo",
      context: { ...context, role: "public", userId: null, cartItems: [] },
      client,
    });

    const search = await execute("search_products", {
      query: "oak",
      category: "all",
      materials: ["oak"],
      minPriceCents: null,
      maxPriceCents: null,
      sort: "featured",
      limit: 6,
      locale: "en",
    });
    const add = await execute("set_cart_item", {
      productId: "prd_hida_chair",
      operation: "increment",
      quantity: 2,
      locale: "en",
    });

    expect(search.ok).toBe(true);
    expect(add.ok).toBe(true);
    expect(client.snapshot().cartItems).toEqual([
      { productId: "prd_hida_chair", quantity: 2 },
    ]);
  });

  it("does not clear the cart without explicit confirmation", async () => {
    const client = createInMemoryAssistantClientEnvironment({
      cartItems: [{ productId: "prd_hida_chair", quantity: 1 }],
    });
    const execute = createAssistantToolExecutor({
      mode: "demo",
      context,
      client,
    });

    const result = await execute("clear_cart", {
      confirm: false,
      locale: "en",
    });

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("CONFIRMATION_REQUIRED");
    expect(client.snapshot().cartItems).toHaveLength(1);
  });

  it("forwards the latest client cart snapshot to a server tool", async () => {
    const client = createInMemoryAssistantClientEnvironment();
    const execute = createAssistantToolExecutor({
      mode: "demo",
      context: { ...context, cartItems: [] },
      client,
      server: createDemoAssistantToolTransport(),
    });

    await execute("set_cart_item", {
      productId: "prd_hida_chair",
      operation: "set",
      quantity: 1,
      locale: "en",
    });
    const order = await execute(
      "place_mock_order",
      {
        customer: {
          email: "buyer@example.com",
          firstName: "Avery",
          lastName: "Stone",
          address: "10 Atelier Lane",
          apartment: null,
          city: "New York",
          region: "NY",
          postalCode: "10001",
          country: "US",
        },
        confirmPayment: true,
        locale: "en",
      },
      "DYNAMIC1",
    );

    expect(order.ok).toBe(true);
    expect(order.data).toMatchObject({
      order: { quote: { lines: [{ product: { id: "prd_hida_chair" } }] } },
    });
  });
});

describe("demo server tools", () => {
  it("persists and recalls memory within a demo identity", async () => {
    const execute = createAssistantToolExecutor({
      mode: "demo",
      context,
      server: createDemoAssistantToolTransport(),
    });

    const remembered = await execute(
      "remember_preference",
      {
        kind: "preference",
        content: "Prefers warm oak and low visual profiles.",
        productIds: ["prd_hida_chair"],
      },
      "call_remember_test",
    );
    const recalled = await execute("recall_memories", {
      query: "warm oak",
      kinds: [],
      limit: 10,
    });

    expect(remembered.ok).toBe(true);
    expect(recalled.ok).toBe(true);
    expect(recalled.data).toMatchObject({
      memories: [
        expect.objectContaining({
          content: "Prefers warm oak and low visual profiles.",
        }),
      ],
    });
  });

  it("creates a confirmed mock order and then an invoice artifact", async () => {
    const execute = createAssistantToolExecutor({
      mode: "demo",
      context,
      server: createDemoAssistantToolTransport(),
    });
    const orderId = "ATL-DEMO-ORDER123";

    const order = await execute(
      "place_mock_order",
      {
        customer: {
          email: "buyer@example.com",
          firstName: "Avery",
          lastName: "Stone",
          address: "10 Atelier Lane",
          apartment: null,
          city: "New York",
          region: "NY",
          postalCode: "10001",
          country: "US",
        },
        confirmPayment: true,
        locale: "en",
      },
      "ORDER123",
    );
    const invoice = await execute("create_invoice_pdf", {
      orderId,
      includeTaxBreakdown: true,
      locale: "en",
    });

    expect(order.ok).toBe(true);
    expect(order.data).toMatchObject({ order: { id: orderId, status: "paid" } });
    expect(invoice.ok).toBe(true);
    expect(invoice.data).toMatchObject({
      orderId,
      artifact: { kind: "invoice", format: "pdf", demo: true },
    });
  });
});

describe("developer log hygiene", () => {
  it("redacts checkout contact details before emitting tool events", () => {
    const redacted = redactAssistantToolArguments("place_mock_order", {
      customer: {
        email: "buyer@example.com",
        address: "10 Atelier Lane",
        postalCode: "10001",
      },
    });

    expect(redacted).not.toMatchObject({
      customer: { email: "buyer@example.com" },
    });
    expect(JSON.stringify(redacted)).not.toContain("10 Atelier Lane");
  });
});
