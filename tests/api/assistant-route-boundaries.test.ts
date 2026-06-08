import type { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const openAIMocks = vi.hoisted(() => ({
  createClientSecret: vi.fn(),
  getOpenAIClient: vi.fn(),
  isOpenAIDemoMode: vi.fn(),
}));

vi.mock("@/lib/ai/openai", () => ({
  getOpenAIClient: openAIMocks.getOpenAIClient,
  isOpenAIDemoMode: openAIMocks.isOpenAIDemoMode,
}));

import { POST as delegateAssistantRequest } from "@/app/api/assistant/delegate/route";
import { POST as appendAssistantHistory } from "@/app/api/assistant/history/route";
import { POST as createAssistantSession } from "@/app/api/assistant/session/route";
import { POST as runAssistantTool } from "@/app/api/assistant/tools/route";
import { GET as downloadArtifact } from "@/app/api/artifacts/[id]/route";
import {
  ASSISTANT_CONVERSATION_COOKIE,
  createAssistantConversationCookie,
} from "@/lib/assistant/access";
import { hashPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import {
  createConversation,
  createGeneratedDocument,
  type AgentConversation,
} from "@/lib/db/agent";
import { createDatabase } from "@/lib/db/client";
import { createOrderFromCart, setCartItem, type OrderDetail } from "@/lib/db/commerce";
import type { PostalAddress, SessionUser } from "@/lib/db/types";
import { createUser } from "@/lib/db/users";

const origin = "https://atlier.test";
const serverApiKey = ["sk", "server-only-do-not-return-1234567890"].join("-");
const shippingAddress: PostalAddress = {
  name: "Owner Shopper",
  line1: "14 Gallery Lane",
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
};

function sessionCookie(token: string) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}`;
}

function sessionRequest(input: {
  token: string;
  conversationId: string;
  requestOrigin?: string;
}) {
  return new Request(`${origin}/api/assistant/session`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: sessionCookie(input.token),
      origin: input.requestOrigin ?? origin,
    },
    body: JSON.stringify({
      locale: "en",
      conversationId: input.conversationId,
    }),
  });
}

function delegateRequest(input: {
  token: string;
  conversationId: string;
  orderId: string;
  forgedUserId: string;
  requestOrigin?: string;
}) {
  return new Request(`${origin}/api/assistant/delegate`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: sessionCookie(input.token),
      origin: input.requestOrigin ?? origin,
    },
    body: JSON.stringify({
      conversationId: input.conversationId,
      request: "Create an invoice for this order.",
      deliverable: "invoice",
      productIds: [],
      orderId: input.orderId,
      urgency: "interactive",
      locale: "en",
      context: {
        conversationId: input.conversationId,
        sessionId: "browser_session",
        userId: input.forgedUserId,
        role: "admin",
        locale: "en",
        cartItems: [],
        wishlistProductIds: [],
        currentPath: "/en/account/orders",
        developerMode: true,
      },
    }),
  });
}

function accountToolRequest(input: {
  token: string;
  conversationId: string;
}) {
  return new Request(`${origin}/api/assistant/tools`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: sessionCookie(input.token),
      origin,
    },
    body: JSON.stringify({
      name: "get_account",
      callId: "call_private_account",
      arguments: { locale: "en" },
      context: {
        conversationId: input.conversationId,
        sessionId: "browser_session",
        userId: null,
        role: "public",
        locale: "en",
        cartItems: [],
        wishlistProductIds: [],
        currentPath: "/en/account",
        developerMode: false,
      },
    }),
  });
}

describe("assistant route trust boundaries", () => {
  let db: DatabaseSync;
  let owner: SessionUser;
  let other: SessionUser;
  let ownerToken: string;
  let otherToken: string;
  let ownerConversation: AgentConversation;
  let otherConversation: AgentConversation;
  let ownerOrder: OrderDetail;

  beforeAll(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;

    owner = createUser(
      {
        email: "route-owner@example.com",
        name: "Owner Shopper",
        passwordHash: hashPassword("OwnerPass!2026"),
      },
      db,
    );
    other = createUser(
      {
        email: "route-other@example.com",
        name: "Other Shopper",
        passwordHash: hashPassword("OtherPass!2026"),
      },
      db,
    );
    ownerToken = createSession(owner.id, {}, db).token;
    otherToken = createSession(other.id, {}, db).token;
    ownerConversation = createConversation({ userId: owner.id }, db);
    otherConversation = createConversation({ userId: other.id }, db);

    setCartItem({ userId: owner.id }, "prd_hida_chair", 1, "en", db);
    ownerOrder = createOrderFromCart(
      {
        identity: { userId: owner.id },
        userId: owner.id,
        email: owner.email,
        shippingAddress,
        locale: "en",
        idempotencyKey: "assistant-route-owner-order",
      },
      db,
    );
  });

  beforeEach(() => {
    vi.stubEnv("OPENAI_API_KEY", serverApiKey);
    openAIMocks.isOpenAIDemoMode.mockReturnValue(true);
    openAIMocks.getOpenAIClient.mockReturnValue({
      realtime: {
        clientSecrets: { create: openAIMocks.createClientSecret },
      },
    });
  });

  afterAll(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("returns only an ephemeral Realtime credential in live mode", async () => {
    openAIMocks.isOpenAIDemoMode.mockReturnValue(false);
    openAIMocks.createClientSecret.mockResolvedValue({
      value: "ek_ephemeral_realtime_credential",
      expires_at: 1_780_905_600,
      session: { id: "realtime_session_1" },
    });

    const response = await createAssistantSession(
      sessionRequest({
        token: ownerToken,
        conversationId: ownerConversation.id,
      }),
    );
    const payload = await response.json();
    const serialized = JSON.stringify(payload);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      mode: "live",
      model: "gpt-realtime-2",
      sessionId: "realtime_session_1",
      clientSecret: "ek_ephemeral_realtime_credential",
      conversationId: ownerConversation.id,
      userId: owner.id,
      role: "user",
    });
    expect(serialized).not.toContain(serverApiKey);
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("set-cookie")).toContain("SameSite=lax");
    expect(response.headers.get("cache-control")).toContain("private");
    expect(response.headers.get("cache-control")).toContain("no-store");

    const [, requestOptions] = openAIMocks.createClientSecret.mock.calls[0];
    expect(JSON.stringify(requestOptions)).not.toContain(owner.id);
    expect(requestOptions).toEqual({
      headers: {
        "OpenAI-Safety-Identifier": expect.stringMatching(/^[a-f0-9]{64}$/),
      },
    });
  });

  it("does not construct or expose a live credential in demo mode", async () => {
    const response = await createAssistantSession(
      sessionRequest({
        token: ownerToken,
        conversationId: ownerConversation.id,
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      mode: "demo",
      model: null,
      clientSecret: null,
      conversationId: ownerConversation.id,
    });
    expect(JSON.stringify(payload)).not.toContain(serverApiKey);
    expect(openAIMocks.getOpenAIClient).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toContain("private");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("rejects cross-origin session, history, and delegate mutations", async () => {
    openAIMocks.isOpenAIDemoMode.mockReturnValue(false);

    const session = await createAssistantSession(
      sessionRequest({
        token: ownerToken,
        conversationId: ownerConversation.id,
        requestOrigin: "https://malicious.example",
      }),
    );
    const history = await appendAssistantHistory(
      new Request(`${origin}/api/assistant/history`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: sessionCookie(ownerToken),
          origin: "https://malicious.example",
        },
        body: JSON.stringify({
          conversationId: ownerConversation.id,
          events: [],
        }),
      }),
    );
    const delegate = await delegateAssistantRequest(
      delegateRequest({
        token: ownerToken,
        conversationId: ownerConversation.id,
        orderId: ownerOrder.id,
        forgedUserId: owner.id,
        requestOrigin: "https://malicious.example",
      }),
    );

    expect(session.status).toBe(403);
    expect(history.status).toBe(403);
    expect(delegate.status).toBe(403);
    expect(openAIMocks.getOpenAIClient).not.toHaveBeenCalled();
  });

  it("rebinds delegated work to the authenticated shopper", async () => {
    const response = await delegateAssistantRequest(
      delegateRequest({
        token: otherToken,
        conversationId: otherConversation.id,
        orderId: ownerOrder.id,
        forgedUserId: owner.id,
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.toolResults).toHaveLength(1);
    expect(payload.toolResults[0]).toMatchObject({
      ok: false,
      error: { code: "ORDER_NOT_FOUND" },
    });
    expect(JSON.stringify(payload)).not.toContain(owner.email);
    expect(response.headers.get("cache-control")).toContain("private");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("marks authenticated tool output as private and non-cacheable", async () => {
    const response = await runAssistantTool(
      accountToolRequest({
        token: ownerToken,
        conversationId: ownerConversation.id,
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      ok: true,
      data: {
        account: {
          id: owner.id,
          email: owner.email,
        },
      },
    });
    expect(response.headers.get("cache-control")).toContain("private");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("moves guest artifacts behind the account boundary when a conversation is claimed", async () => {
    const guestConversation = createConversation({ userId: null }, db);
    const guestDocument = createGeneratedDocument(
      {
        userId: null,
        conversationId: guestConversation.id,
        kind: "COMPARISON_REPORT",
        title: "Guest comparison",
        filePath: "sqlite://generated_documents/claimed-guest-document",
        fileName: "guest-comparison.pdf",
        mimeType: "application/pdf",
        bytes: Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]),
        metadata: {},
      },
      db,
    );
    const signedConversation = createAssistantConversationCookie(
      guestConversation.id,
    );
    const claim = await createAssistantSession(
      new Request(`${origin}/api/assistant/session`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: [
            sessionCookie(ownerToken),
            `${ASSISTANT_CONVERSATION_COOKIE}=${encodeURIComponent(signedConversation)}`,
          ].join("; "),
          origin,
        },
        body: JSON.stringify({
          locale: "en",
          conversationId: guestConversation.id,
        }),
      }),
    );

    const cookieOnly = await downloadArtifact(
      new Request(`${origin}/api/artifacts/${guestDocument.id}`, {
        headers: {
          cookie: `${ASSISTANT_CONVERSATION_COOKIE}=${encodeURIComponent(signedConversation)}`,
        },
      }),
      { params: Promise.resolve({ id: guestDocument.id }) },
    );
    const accountOwner = await downloadArtifact(
      new Request(`${origin}/api/artifacts/${guestDocument.id}`, {
        headers: { cookie: sessionCookie(ownerToken) },
      }),
      { params: Promise.resolve({ id: guestDocument.id }) },
    );

    expect(claim.status).toBe(200);
    expect(cookieOnly.status).toBe(404);
    expect(accountOwner.status).toBe(200);
  });
});
