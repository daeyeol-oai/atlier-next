import { z } from "zod";

import type {
  CartItem,
  LocalizedProduct,
  StoreLocale,
} from "@/lib/store/types";

export const assistantToolModeSchema = z.enum(["live", "demo"]);
export type AssistantToolMode = z.infer<typeof assistantToolModeSchema>;

export const assistantToolRuntimeSchema = z.enum(["client", "server"]);
export type AssistantToolRuntime = z.infer<typeof assistantToolRuntimeSchema>;

export const assistantToolProfileSchema = z.enum([
  "realtime",
  "delegate",
  "admin",
]);
export type AssistantToolProfile = z.infer<typeof assistantToolProfileSchema>;

export const assistantToolRoleSchema = z.enum(["public", "user", "admin"]);
export type AssistantToolRole = z.infer<typeof assistantToolRoleSchema>;

export function normalizeAssistantToolRole(
  value?: string | null,
): AssistantToolRole {
  if (value === "ADMIN" || value === "admin") return "admin";
  if (value === "CUSTOMER" || value === "user") return "user";
  return "public";
}

export const assistantToolSideEffectSchema = z.enum([
  "none",
  "local_state",
  "account_write",
  "order_write",
  "artifact_write",
  "external_write",
]);
export type AssistantToolSideEffect = z.infer<
  typeof assistantToolSideEffectSchema
>;

export const assistantToolContextSchema = z
  .object({
    conversationId: z.string().min(1).max(160),
    sessionId: z.string().min(1).max(160),
    userId: z.string().min(1).max(160).nullable(),
    role: assistantToolRoleSchema,
    locale: z.enum(["en", "ko", "zh"]),
    cartItems: z
      .array(
        z
          .object({
            productId: z.string().min(1).max(160),
            quantity: z.number().int().min(1).max(10),
          })
          .strict(),
      )
      .max(50),
    wishlistProductIds: z.array(z.string().min(1).max(160)).max(100),
    currentPath: z.string().max(500).nullable(),
    developerMode: z.boolean(),
  })
  .strict();

export type AssistantToolContext = z.infer<typeof assistantToolContextSchema>;

export const assistantToolErrorSchema = z
  .object({
    code: z.string().min(1).max(120),
    message: z.string().min(1).max(2_000),
    retryable: z.boolean(),
  })
  .strict();

export type AssistantToolError = z.infer<typeof assistantToolErrorSchema>;

export const assistantToolResultSchema = z
  .object({
    ok: z.boolean(),
    toolName: z.string().min(1).max(120),
    callId: z.string().min(1).max(160),
    mode: assistantToolModeSchema,
    message: z.string().max(4_000),
    data: z.unknown().nullable(),
    error: assistantToolErrorSchema.nullable(),
  })
  .strict();

export type AssistantToolResult<T = unknown> = Omit<
  z.infer<typeof assistantToolResultSchema>,
  "data"
> & {
  data: T | null;
};

export const assistantToolRequestSchema = z
  .object({
    name: z.string().min(1).max(120),
    callId: z.string().min(1).max(160),
    arguments: z.unknown(),
    context: assistantToolContextSchema,
  })
  .strict();

export type AssistantToolRequest = z.infer<typeof assistantToolRequestSchema>;

/**
 * Rebinds browser-supplied authorization hints to the trusted server session.
 * API routes must call this after parsing and must separately verify that the
 * authenticated user owns the referenced conversation.
 */
export function bindAssistantToolRequestAuth(
  request: AssistantToolRequest,
  session: { id: string; role: string } | null,
): AssistantToolRequest {
  return {
    ...request,
    context: {
      ...request.context,
      userId: session?.id ?? null,
      role: normalizeAssistantToolRole(session?.role),
    },
  };
}

export type AssistantToolTransport = (
  request: AssistantToolRequest,
) => Promise<AssistantToolResult>;

export type AssistantClientState = {
  locale: StoreLocale;
  cartItems: CartItem[];
  wishlistProductIds: string[];
  currentPath: string | null;
};

export type AssistantClientEnvironment = {
  getState: () => AssistantClientState;
  getCatalogProducts?: (
    locale: StoreLocale,
  ) => Promise<LocalizedProduct[]> | LocalizedProduct[];
  replaceCartItems: (items: CartItem[]) => void | Promise<void>;
  replaceWishlistProductIds: (productIds: string[]) => void | Promise<void>;
  setLocale: (locale: StoreLocale) => void | Promise<void>;
  navigate: (path: string) => void | Promise<void>;
  onCheckoutRequested?: () => void | Promise<void>;
};

export const assistantToolEventSchema = z
  .object({
    id: z.string().min(1).max(160),
    callId: z.string().min(1).max(160),
    toolName: z.string().min(1).max(120),
    runtime: assistantToolRuntimeSchema,
    phase: z.enum(["requested", "started", "completed", "failed"]),
    timestamp: z.string().datetime(),
    durationMs: z.number().nonnegative().nullable(),
    arguments: z.unknown().nullable(),
    result: assistantToolResultSchema.nullable(),
  })
  .strict();

export type AssistantToolEvent = z.infer<typeof assistantToolEventSchema>;
export type AssistantToolEventListener = (
  event: AssistantToolEvent,
) => void | Promise<void>;

export type AssistantToolExecutionOptions = {
  mode: AssistantToolMode;
  context:
    | AssistantToolContext
    | (() => AssistantToolContext | Promise<AssistantToolContext>);
  client?: AssistantClientEnvironment;
  server?: AssistantToolTransport;
  onEvent?: AssistantToolEventListener;
};

export function createAssistantToolCallId(prefix = "call"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

export function assistantToolSuccess<T>(input: {
  toolName: string;
  callId: string;
  mode: AssistantToolMode;
  message: string;
  data?: T | null;
}): AssistantToolResult<T> {
  return {
    ok: true,
    toolName: input.toolName,
    callId: input.callId,
    mode: input.mode,
    message: input.message,
    data: input.data ?? null,
    error: null,
  };
}

export function assistantToolFailure(input: {
  toolName: string;
  callId: string;
  mode: AssistantToolMode;
  code: string;
  message: string;
  retryable?: boolean;
}): AssistantToolResult {
  return {
    ok: false,
    toolName: input.toolName,
    callId: input.callId,
    mode: input.mode,
    message: input.message,
    data: null,
    error: {
      code: input.code,
      message: input.message,
      retryable: input.retryable ?? false,
    },
  };
}
