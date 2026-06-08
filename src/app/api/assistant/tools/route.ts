import { NextResponse } from "next/server";

import { getAssistantConversationId } from "@/lib/assistant/access";
import { requireAssistantConversation } from "@/lib/assistant/persistence";
import { enforceAssistantRateLimit } from "@/lib/assistant/rate-limit";
import { createServerAssistantRuntime } from "@/lib/assistant/runtime";
import {
  assistantToolRequestSchema,
  bindAssistantToolRequestAuth,
} from "@/lib/assistant/tools/contracts";
import { assertSameOrigin, readJsonObject, RequestValidationError } from "@/lib/auth/request";
import { clearSessionCookie, jsonError } from "@/lib/auth/response";
import {
  attachGuestCartCookie,
  resolveCommerceIdentity,
} from "@/lib/store/server-identity";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = assistantToolRequestSchema.safeParse(
      await readJsonObject(request),
    );
    if (!parsed.success) {
      throw new RequestValidationError("Invalid assistant tool request.");
    }

    const resolved = await resolveCommerceIdentity(request);
    const trusted = bindAssistantToolRequestAuth(parsed.data, resolved.user);
    const cookieConversationId = getAssistantConversationId(request);
    requireAssistantConversation({
      conversationId: trusted.context.conversationId,
      cookieId: cookieConversationId,
      user: resolved.user,
    });
    enforceAssistantRateLimit(request, "tool", resolved.user?.id, {
      limit: resolved.user ? 120 : 60,
    });
    if (trusted.name === "delegate_complex_request") {
      enforceAssistantRateLimit(request, "delegate", resolved.user?.id, {
        limit: resolved.user ? 30 : 8,
      });
    }
    if (
      trusted.name === "generate_comparison_report" ||
      trusted.name === "create_invoice_pdf"
    ) {
      enforceAssistantRateLimit(request, "artifact", resolved.user?.id, {
        limit: resolved.user ? 20 : 8,
      });
    }

    const executor = createServerAssistantRuntime({
      request,
      user: resolved.user,
      commerceIdentity: resolved.identity,
      context: trusted.context,
    });
    const result = await executor(
      trusted.name,
      trusted.arguments,
      trusted.callId,
    );

    let response: NextResponse = attachGuestCartCookie(
      NextResponse.json(result, {
        headers: { "Cache-Control": "private, no-store" },
      }),
      resolved.guestTokenToSet,
    );
    if (
      result.data &&
      typeof result.data === "object" &&
      "clearSessionCookie" in result.data &&
      result.data.clearSessionCookie === true
    ) {
      response = clearSessionCookie(response);
    }
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
