import "server-only";

import type { CartIdentity, SessionUser } from "@/lib/db/types";
import { isOpenAIDemoMode } from "@/lib/ai/openai";
import { getStorefrontProducts } from "@/lib/store/repository";
import { runGpt55Delegate } from "./delegate";
import {
  appendAssistantToolEvent,
  getAssistantMemories,
  getNormalizedAssistantEvents,
} from "./persistence";
import { createServerAssistantToolTransport } from "./server-tools";
import { createInMemoryAssistantClientEnvironment } from "./tools/client";
import type {
  AssistantClientEnvironment,
  AssistantToolContext,
} from "./tools/contracts";
import {
  createAssistantToolExecutor,
  type AssistantToolExecutor,
} from "./tools/executor";

export function createServerAssistantRuntime(input: {
  request: Request;
  user: SessionUser | null;
  commerceIdentity: CartIdentity;
  context: AssistantToolContext;
  client?: AssistantClientEnvironment;
}): AssistantToolExecutor {
  const client =
    input.client ??
    createInMemoryAssistantClientEnvironment({
      locale: input.context.locale,
      cartItems: input.context.cartItems,
      wishlistProductIds: input.context.wishlistProductIds,
      currentPath: input.context.currentPath,
    }, {
      getCatalogProducts: (locale) => getStorefrontProducts(locale),
    });

  const server = createServerAssistantToolTransport({
    request: input.request,
    user: input.user,
    commerceIdentity: input.commerceIdentity,
    runDelegate: async ({ request, context }) =>
      runGpt55Delegate({
        request,
        context,
        events: getNormalizedAssistantEvents(context.conversationId),
        memories: input.user ? getAssistantMemories(input.user.id) : [],
        executor,
      }),
  });

  const executor = createAssistantToolExecutor({
    mode: isOpenAIDemoMode() ? "demo" : "live",
    context: () => input.context,
    client,
    server,
    onEvent: (event) => {
      appendAssistantToolEvent(input.context.conversationId, event);
    },
  });

  return executor;
}
