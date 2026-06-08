import { describe, expect, it } from "vitest";

import {
  ASSISTANT_CONVERSATION_COOKIE,
  createAssistantConversationCookie,
  getAssistantConversationId,
  verifyAssistantConversationCookie,
} from "@/lib/assistant/access";
import { canDownloadArtifact } from "@/lib/assistant/artifacts/store";
import type { GeneratedDocument } from "@/lib/db/agent";
import type { SessionUser } from "@/lib/db/types";

const owner: SessionUser = {
  id: "user_owner",
  email: "owner@example.com",
  name: "Owner",
  role: "CUSTOMER",
  locale: "en",
};
const otherUser: SessionUser = {
  ...owner,
  id: "user_other",
  email: "other@example.com",
};
const admin: SessionUser = {
  ...owner,
  id: "user_admin",
  email: "admin@example.com",
  role: "ADMIN",
};

function document(
  patch: Partial<GeneratedDocument> = {},
): GeneratedDocument {
  return {
    id: "document_1",
    userId: owner.id,
    conversationId: "conversation_1",
    orderId: null,
    kind: "INVOICE",
    title: "Invoice ATL-2026-0001",
    filePath: "sqlite://generated_documents/document_1",
    fileName: "invoice.pdf",
    mimeType: "application/pdf",
    bytes: Uint8Array.from([1, 2, 3]),
    byteLength: 3,
    metadata: {},
    createdAt: "2026-06-08T09:00:00.000Z",
    ...patch,
  };
}

describe("assistant artifact ownership", () => {
  it("allows the owning customer and an administrator, but not another customer", () => {
    expect(
      canDownloadArtifact({
        document: document(),
        user: owner,
        cookieConversationId: null,
      }),
    ).toBe(true);
    expect(
      canDownloadArtifact({
        document: document(),
        user: admin,
        cookieConversationId: null,
      }),
    ).toBe(true);
    expect(
      canDownloadArtifact({
        document: document(),
        user: otherUser,
        cookieConversationId: "conversation_1",
      }),
    ).toBe(false);
  });

  it("allows an unowned guest artifact only with its signed conversation identity", () => {
    const guestDocument = document({ userId: null });

    expect(
      canDownloadArtifact({
        document: guestDocument,
        user: null,
        cookieConversationId: "conversation_1",
      }),
    ).toBe(true);
    expect(
      canDownloadArtifact({
        document: guestDocument,
        user: null,
        cookieConversationId: "conversation_other",
      }),
    ).toBe(false);
  });
});

describe("signed assistant conversation cookie", () => {
  it("round-trips the conversation id and rejects tampering", () => {
    const cookie = createAssistantConversationCookie("conversation_1");
    const request = new Request("https://atlier.test", {
      headers: {
        cookie: `${ASSISTANT_CONVERSATION_COOKIE}=${encodeURIComponent(cookie)}`,
      },
    });

    expect(verifyAssistantConversationCookie(cookie)).toBe("conversation_1");
    expect(getAssistantConversationId(request)).toBe("conversation_1");
    expect(
      verifyAssistantConversationCookie(cookie.replace("conversation_1", "conversation_2")),
    ).toBeNull();
  });
});
