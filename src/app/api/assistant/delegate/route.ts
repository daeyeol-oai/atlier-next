import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { isOpenAIDemoMode } from "@/lib/ai/openai";
import { getAssistantConversationId } from "@/lib/assistant/access";
import { runGpt55Delegate } from "@/lib/assistant/delegate";
import {
  appendNormalizedAssistantEvents,
  getAssistantMemories,
  getNormalizedAssistantEvents,
  requireAssistantConversation,
} from "@/lib/assistant/persistence";
import { enforceAssistantRateLimit } from "@/lib/assistant/rate-limit";
import { createServerAssistantRuntime } from "@/lib/assistant/runtime";
import {
  assistantToolContextSchema,
  normalizeAssistantToolRole,
} from "@/lib/assistant/tools/contracts";
import { createInMemoryAssistantClientEnvironment } from "@/lib/assistant/tools/client";
import {
  delegateComplexRequestInputSchema,
  storeLocaleSchema,
} from "@/lib/assistant/tools/schemas";
import { assertSameOrigin, readJsonObject, RequestValidationError } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import {
  attachGuestCartCookie,
  resolveCommerceIdentity,
} from "@/lib/store/server-identity";
import { getStorefrontProducts } from "@/lib/store/repository";

export const runtime = "nodejs";

const requestSchema = z
  .object({
    conversationId: z.string().trim().min(1).max(128),
    request: z.string().trim().min(1).max(8_000),
    deliverable: z
      .enum(["answer", "shopping_plan", "comparison", "invoice", "report"])
      .default("answer"),
    productIds: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
    orderId: z.string().trim().min(1).max(160).nullable().default(null),
    urgency: z.enum(["interactive", "thorough"]).default("interactive"),
    context: assistantToolContextSchema,
    locale: storeLocaleSchema.optional(),
  })
  .strict();

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = requestSchema.safeParse(await readJsonObject(request));
    if (!parsed.success) {
      throw new RequestValidationError("Invalid delegated assistant request.");
    }

    const resolved = await resolveCommerceIdentity(request);
    enforceAssistantRateLimit(request, "delegate", resolved.user?.id, {
      limit: resolved.user ? 30 : 8,
    });
    const cookieConversationId = getAssistantConversationId(request);
    requireAssistantConversation({
      conversationId: parsed.data.conversationId,
      cookieId: cookieConversationId,
      user: resolved.user,
    });

    const context = assistantToolContextSchema.parse({
      ...parsed.data.context,
      conversationId: parsed.data.conversationId,
      userId: resolved.user?.id ?? null,
      role: normalizeAssistantToolRole(resolved.user?.role),
      locale: parsed.data.locale ?? parsed.data.context.locale,
    });
    const client = createInMemoryAssistantClientEnvironment(
      {
        locale: context.locale,
        cartItems: context.cartItems,
        wishlistProductIds: context.wishlistProductIds,
        currentPath: context.currentPath,
      },
      { getCatalogProducts: getStorefrontProducts },
    );

    appendNormalizedAssistantEvents(context.conversationId, [
      {
        id: `text-user:${randomUUID()}`,
        conversationId: context.conversationId,
        sequence: getNormalizedAssistantEvents(context.conversationId).length,
        occurredAt: new Date().toISOString(),
        kind: "message",
        role: "user",
        content: parsed.data.request,
        status: "completed",
        source: "application",
      },
    ]);

    const executor = createServerAssistantRuntime({
      request,
      user: resolved.user,
      commerceIdentity: resolved.identity,
      context,
      client,
    });
    const delegatedRequest = delegateComplexRequestInputSchema.parse({
      request:
        parsed.data.request.length >= 10
          ? parsed.data.request
          : `User request: ${parsed.data.request}`,
      deliverable: parsed.data.deliverable,
      productIds: parsed.data.productIds,
      orderId: parsed.data.orderId,
      urgency: parsed.data.urgency,
    });
    const result = await runGpt55Delegate({
      request: delegatedRequest,
      context,
      events: getNormalizedAssistantEvents(context.conversationId),
      memories: resolved.user ? getAssistantMemories(resolved.user.id) : [],
      executor,
    });

    appendNormalizedAssistantEvents(context.conversationId, [
      {
        id: `text-assistant:${randomUUID()}`,
        conversationId: context.conversationId,
        sequence: getNormalizedAssistantEvents(context.conversationId).length,
        occurredAt: new Date().toISOString(),
        kind: "message",
        role: "assistant",
        content: result.message,
        status: "completed",
        source: isOpenAIDemoMode() ? "demo" : "gpt-5.5",
        metadata: { model: result.model, artifacts: result.artifacts },
      },
    ]);

    return attachGuestCartCookie(
      NextResponse.json(
        { ...result, clientState: client.snapshot() },
        { headers: { "Cache-Control": "private, no-store" } },
      ),
      resolved.guestTokenToSet,
    );
  } catch (error) {
    return jsonError(error);
  }
}
