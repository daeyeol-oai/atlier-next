import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const ASSISTANT_CONVERSATION_COOKIE = "atlier_assistant_conversation";
export const ASSISTANT_CONVERSATION_TTL_SECONDS = 60 * 60 * 24 * 30;

function accessSecret() {
  const configured =
    process.env.ASSISTANT_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  if (
    configured &&
    (process.env.NODE_ENV !== "production" || configured.length >= 32)
  ) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "ASSISTANT_SECRET or AUTH_SECRET with at least 32 characters is required in production.",
    );
  }
  return "atlier-development-assistant-secret-change-me";
}

function signature(conversationId: string) {
  return createHmac("sha256", accessSecret())
    .update(conversationId)
    .digest("base64url");
}

export function createAssistantConversationCookie(conversationId: string) {
  return `${conversationId}.${signature(conversationId)}`;
}

export function verifyAssistantConversationCookie(value: string | null) {
  if (!value) return null;
  const separator = value.lastIndexOf(".");
  if (separator < 1) return null;
  const conversationId = value.slice(0, separator);
  const provided = value.slice(separator + 1);
  const expected = signature(conversationId);
  const providedBytes = Buffer.from(provided);
  const expectedBytes = Buffer.from(expected);
  if (
    providedBytes.length !== expectedBytes.length ||
    !timingSafeEqual(providedBytes, expectedBytes)
  ) {
    return null;
  }
  return conversationId;
}

export function getAssistantConversationId(request: Request) {
  const cookie = request.headers.get("cookie");
  if (!cookie) return null;
  for (const entry of cookie.split(";")) {
    const [key, ...parts] = entry.trim().split("=");
    if (key === ASSISTANT_CONVERSATION_COOKIE) {
      return verifyAssistantConversationCookie(
        decodeURIComponent(parts.join("=")),
      );
    }
  }
  return null;
}

export function assistantConversationCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: ASSISTANT_CONVERSATION_TTL_SECONDS,
  };
}
