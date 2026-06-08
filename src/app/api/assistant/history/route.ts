import { NextResponse } from "next/server";

import { getAssistantConversationId } from "@/lib/assistant/access";
import {
  appendNormalizedAssistantEvents,
  getNormalizedAssistantEvents,
  requireAssistantConversation,
} from "@/lib/assistant/persistence";
import { enforceAssistantRateLimit } from "@/lib/assistant/rate-limit";
import {
  appendAssistantEventsSchema,
  MAX_ASSISTANT_HISTORY_BODY_BYTES,
  MAX_ASSISTANT_HISTORY_EVENTS_PER_CONVERSATION,
  normalizeClientAssistantEvents,
} from "@/lib/assistant/history";
import { assistantToolRegistry } from "@/lib/assistant/tools";
import { assertSameOrigin, RequestValidationError } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

const clientToolNames = new Set(
  Object.values(assistantToolRegistry)
    .filter((definition) => definition.runtime === "client")
    .map((definition) => definition.name),
);

export async function GET(request: Request) {
  try {
    const user = await getSession(request);
    enforceAssistantRateLimit(request, "history", user?.id, {
      limit: user ? 90 : 45,
    });
    const cookieConversationId = getAssistantConversationId(request);
    const requestedId = new URL(request.url).searchParams.get("conversationId");
    const conversationId = requestedId ?? cookieConversationId;
    if (!conversationId) {
      throw new RequestValidationError("conversationId is required.");
    }
    requireAssistantConversation({
      conversationId,
      cookieId: cookieConversationId,
      user,
    });
    return NextResponse.json(
      {
        conversationId,
        events: getNormalizedAssistantEvents(conversationId),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = appendAssistantEventsSchema.safeParse(
      await readAssistantHistoryBody(request),
    );
    if (!parsed.success) {
      throw new RequestValidationError("Invalid assistant history payload.");
    }
    const user = await getSession(request);
    enforceAssistantRateLimit(request, "history", user?.id, {
      limit: user ? 90 : 45,
    });
    const cookieConversationId = getAssistantConversationId(request);
    requireAssistantConversation({
      conversationId: parsed.data.conversationId,
      cookieId: cookieConversationId,
      user,
    });
    if (
      parsed.data.events.some(
        (event) => event.conversationId !== parsed.data.conversationId,
      )
    ) {
      throw new RequestValidationError(
        "History events must match the authorized conversation.",
      );
    }
    const normalized = normalizeClientAssistantEvents({
      conversationId: parsed.data.conversationId,
      events: parsed.data.events,
      allowedToolNames: clientToolNames,
    });
    const appended = appendNormalizedAssistantEvents(
      parsed.data.conversationId,
      normalized,
      {
        updateExisting: false,
        maxTotalEvents: MAX_ASSISTANT_HISTORY_EVENTS_PER_CONVERSATION,
      },
    );
    return NextResponse.json(
      {
        ok: true,
        accepted: appended.length,
        events: getNormalizedAssistantEvents(parsed.data.conversationId),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

async function readAssistantHistoryBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new RequestValidationError("Content-Type must be application/json.", 415);
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_ASSISTANT_HISTORY_BODY_BYTES
  ) {
    throw new RequestValidationError("Assistant history request is too large.", 413);
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_ASSISTANT_HISTORY_BODY_BYTES) {
    throw new RequestValidationError("Assistant history request is too large.", 413);
  }
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error();
    }
    return value;
  } catch {
    throw new RequestValidationError("Invalid JSON body.", 400);
  }
}
