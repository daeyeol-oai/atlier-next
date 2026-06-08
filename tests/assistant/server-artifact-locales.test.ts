import type { DatabaseSync } from "node:sqlite";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getArtifactDocument } from "@/lib/assistant/artifacts/store";
import { createServerAssistantToolTransport } from "@/lib/assistant/server-tools";
import type {
  AssistantToolContext,
  AssistantToolResult,
  AssistantToolTransport,
} from "@/lib/assistant/tools/contracts";
import { hashPassword } from "@/lib/auth/password";
import { createConversation } from "@/lib/db/agent";
import { createDatabase } from "@/lib/db/client";
import { createOrderFromCart, setCartItem } from "@/lib/db/commerce";
import type { PostalAddress, SessionUser } from "@/lib/db/types";
import { createUser } from "@/lib/db/users";

const shippingAddress: PostalAddress = {
  name: "Avery Stone",
  line1: "14 Gallery Lane",
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
};

function storedArtifact(result: AssistantToolResult) {
  if (!result.ok) throw new Error(result.error?.message ?? result.message);
  return (result.data as {
    artifact: {
      id: string;
      metadata: Record<string, unknown>;
    };
  }).artifact;
}

describe("server artifact locale propagation", () => {
  let db: DatabaseSync;
  let user: SessionUser;
  let context: AssistantToolContext;
  let transport: AssistantToolTransport;
  let orderId: string;

  beforeEach(() => {
    vi.stubEnv("OPENAI_DEMO_MODE", "1");
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    user = createUser(
      {
        email: "artifact-locale@example.com",
        name: "Avery Stone",
        passwordHash: hashPassword("ArtifactLocale!2026"),
      },
      db,
    );
    const conversation = createConversation({ userId: user.id }, db);
    setCartItem({ userId: user.id }, "prd_hida_chair", 1, "en", db);
    orderId = createOrderFromCart(
      {
        identity: { userId: user.id },
        userId: user.id,
        email: user.email,
        shippingAddress,
        locale: "en",
        idempotencyKey: "artifact-locale-order",
      },
      db,
    ).id;
    context = {
      conversationId: conversation.id,
      sessionId: "session_artifact_locale",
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
      runDelegate: async () => {
        throw new Error("Delegate should not run for document tools.");
      },
    });
  });

  afterEach(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  it("passes the requested locale into comparison HTML generation", async () => {
    const result = await transport({
      name: "generate_comparison_report",
      callId: "call_zh_comparison",
      arguments: {
        productIds: ["prd_hida_chair", "prd_disc_table"],
        title: null,
        priorities: [],
        format: "html",
        locale: "zh",
      },
      context: { ...context, locale: "zh", currentPath: "/zh" },
    });
    const artifact = storedArtifact(result);
    const document = getArtifactDocument(artifact.id);
    const html = Buffer.from(document?.bytes ?? []).toString("utf8");

    expect(artifact.metadata.locale).toBe("zh");
    expect(html).toContain('<html lang="zh-CN">');
    expect(html).toContain(">价格<");
    expect(html).toContain(">推荐<");
  });

  it("passes the requested locale into invoice PDF generation", async () => {
    const result = await transport({
      name: "create_invoice_pdf",
      callId: "call_ko_invoice",
      arguments: {
        orderId,
        includeTaxBreakdown: true,
        locale: "ko",
      },
      context: { ...context, locale: "ko", currentPath: "/ko/account" },
    });
    const artifact = storedArtifact(result);
    const document = getArtifactDocument(artifact.id);
    const bytes = document?.bytes ?? new Uint8Array();
    const pdf = await PDFDocument.load(bytes);

    expect(artifact.metadata.locale).toBe("ko");
    expect(pdf.getTitle()).toContain("ATLIER 청구서");
    expect(Buffer.from(bytes).toString("latin1")).toContain("NotoSansCJKkr");
  });
});
