import { ZodError } from "zod";

import { createMockOrder } from "@/lib/store/checkout";

import { executeClientAssistantTool } from "./client";
import {
  assistantToolContextSchema,
  assistantToolFailure,
  assistantToolResultSchema,
  assistantToolSuccess,
  createAssistantToolCallId,
  type AssistantToolContext,
  type AssistantToolEvent,
  type AssistantToolExecutionOptions,
  type AssistantToolRequest,
  type AssistantToolResult,
  type AssistantToolTransport,
} from "./contracts";
import {
  assistantToolRegistry,
  canRoleUseAssistantTool,
  getAssistantToolDefinition,
  isAssistantToolName,
  parseAssistantToolInput,
  type AssistantToolName,
} from "./registry";
import {
  createInvoicePdfInputSchema,
  delegateComplexRequestInputSchema,
  forgetPreferenceInputSchema,
  generateComparisonReportInputSchema,
  getAccountInputSchema,
  getOrderInputSchema,
  listOrdersInputSchema,
  placeMockOrderInputSchema,
  recallMemoriesInputSchema,
  rememberPreferenceInputSchema,
  signOutInputSchema,
  submitSiteImprovementInputSchema,
  updateAccountInputSchema,
} from "./schemas";

export type AssistantToolExecutor = (
  name: AssistantToolName | string,
  argumentsValue: unknown,
  callId?: string,
) => Promise<AssistantToolResult>;

function eventId(callId: string, phase: AssistantToolEvent["phase"]): string {
  return `${callId}:${phase}:${Date.now().toString(36)}`;
}

function redactText(value: string): string {
  if (value.length <= 4) return "***";
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

export function redactAssistantToolArguments(
  name: string,
  argumentsValue: unknown,
): unknown {
  if (!argumentsValue || typeof argumentsValue !== "object") {
    return argumentsValue;
  }

  const record = structuredClone(argumentsValue) as Record<string, unknown>;
  if (name === "place_mock_order" && record.customer) {
    const customer = record.customer as Record<string, unknown>;
    for (const field of ["email", "address", "apartment", "postalCode", "phone"]) {
      if (typeof customer[field] === "string") {
        customer[field] = redactText(customer[field]);
      }
    }
  }
  if (name === "update_account" && typeof record.phone === "string") {
    record.phone = redactText(record.phone);
  }
  return record;
}

async function emit(
  options: AssistantToolExecutionOptions,
  event: AssistantToolEvent,
): Promise<void> {
  await options.onEvent?.(event);
}

function formatValidationError(error: ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const path = issue.path.length ? issue.path.join(".") : "arguments";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

export function createAssistantToolExecutor(
  options: AssistantToolExecutionOptions,
): AssistantToolExecutor {
  return async (nameValue, argumentsValue, requestedCallId) => {
    const callId = requestedCallId ?? createAssistantToolCallId("tool");
    const startedAt = Date.now();

    if (!isAssistantToolName(nameValue)) {
      return assistantToolFailure({
        toolName: nameValue,
        callId,
        mode: options.mode,
        code: "TOOL_NOT_FOUND",
        message: `Unknown assistant tool: ${nameValue}`,
      });
    }

    const name = nameValue;
    const definition = getAssistantToolDefinition(name);
    const redactedArguments = redactAssistantToolArguments(name, argumentsValue);
    const baseContext =
      typeof options.context === "function"
        ? await options.context()
        : options.context;
    const clientState = options.client?.getState();
    const context = assistantToolContextSchema.parse(
      clientState
        ? {
            ...baseContext,
            locale: clientState.locale,
            cartItems: clientState.cartItems,
            wishlistProductIds: clientState.wishlistProductIds,
            currentPath: clientState.currentPath,
          }
        : baseContext,
    );

    await emit(options, {
      id: eventId(callId, "requested"),
      callId,
      toolName: name,
      runtime: definition.runtime,
      phase: "requested",
      timestamp: new Date().toISOString(),
      durationMs: null,
      arguments: redactedArguments,
      result: null,
    });

    if (!canRoleUseAssistantTool(context.role, definition)) {
      const result = assistantToolFailure({
        toolName: name,
        callId,
        mode: options.mode,
        code: "AUTHORIZATION_REQUIRED",
        message: `The ${name} tool requires the ${definition.minimumRole} role.`,
      });
      await emit(options, {
        id: eventId(callId, "failed"),
        callId,
        toolName: name,
        runtime: definition.runtime,
        phase: "failed",
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        arguments: redactedArguments,
        result,
      });
      return result;
    }

    let parsedArguments: unknown;
    try {
      parsedArguments = parseAssistantToolInput(name, argumentsValue);
    } catch (error) {
      const message =
        error instanceof ZodError
          ? formatValidationError(error)
          : "Tool arguments failed validation.";
      const result = assistantToolFailure({
        toolName: name,
        callId,
        mode: options.mode,
        code: "INVALID_TOOL_ARGUMENTS",
        message,
      });
      await emit(options, {
        id: eventId(callId, "failed"),
        callId,
        toolName: name,
        runtime: definition.runtime,
        phase: "failed",
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        arguments: redactedArguments,
        result,
      });
      return result;
    }

    if (options.mode === "demo" && !definition.availableInDemo) {
      return assistantToolFailure({
        toolName: name,
        callId,
        mode: options.mode,
        code: "DEMO_TOOL_UNAVAILABLE",
        message: `${name} is unavailable in demo mode.`,
      });
    }

    await emit(options, {
      id: eventId(callId, "started"),
      callId,
      toolName: name,
      runtime: definition.runtime,
      phase: "started",
      timestamp: new Date().toISOString(),
      durationMs: null,
      arguments: redactedArguments,
      result: null,
    });

    try {
      let result: AssistantToolResult;
      if (definition.runtime === "client") {
        if (!options.client) {
          result = assistantToolFailure({
            toolName: name,
            callId,
            mode: options.mode,
            code: "CLIENT_RUNTIME_UNAVAILABLE",
            message: "The browser tool environment is not connected.",
            retryable: true,
          });
        } else {
          result = await executeClientAssistantTool({
            name,
            arguments: parsedArguments,
            callId,
            mode: options.mode,
            environment: options.client,
          });
        }
      } else {
        const transport =
          options.server ??
          (options.mode === "demo"
            ? createDemoAssistantToolTransport()
            : undefined);
        if (!transport) {
          result = assistantToolFailure({
            toolName: name,
            callId,
            mode: options.mode,
            code: "SERVER_RUNTIME_UNAVAILABLE",
            message: "The secure assistant tool service is unavailable.",
            retryable: true,
          });
        } else {
          result = await transport({
            name,
            callId,
            arguments: parsedArguments,
            context,
          });
        }
      }

      const phase = result.ok ? "completed" : "failed";
      await emit(options, {
        id: eventId(callId, phase),
        callId,
        toolName: name,
        runtime: definition.runtime,
        phase,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        arguments: redactedArguments,
        result,
      });
      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The tool failed unexpectedly.";
      const result = assistantToolFailure({
        toolName: name,
        callId,
        mode: options.mode,
        code: "TOOL_EXECUTION_FAILED",
        message,
        retryable: true,
      });
      await emit(options, {
        id: eventId(callId, "failed"),
        callId,
        toolName: name,
        runtime: definition.runtime,
        phase: "failed",
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        arguments: redactedArguments,
        result,
      });
      return result;
    }
  };
}

export function createHttpAssistantToolTransport(options?: {
  endpoint?: string;
  fetcher?: typeof fetch;
}): AssistantToolTransport {
  const endpoint = options?.endpoint ?? "/api/assistant/tools";
  const fetcher = options?.fetcher ?? fetch;

  return async (request) => {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    const body = (await response.json().catch(() => null)) as unknown;

    if (!response.ok) {
      const detail =
        body && typeof body === "object" && "message" in body
          ? String((body as { message: unknown }).message)
          : `Assistant tool request failed with HTTP ${response.status}.`;
      return assistantToolFailure({
        toolName: request.name,
        callId: request.callId,
        mode: "live",
        code: "TOOL_HTTP_ERROR",
        message: detail,
        retryable: response.status >= 500,
      });
    }

    return assistantToolResultSchema.parse(body);
  };
}

type DemoMemory = {
  id: string;
  kind: "preference" | "constraint" | "project" | "delivery";
  content: string;
  productIds: string[];
  createdAt: string;
};

type DemoAccount = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  preferredLocale: "en" | "ko" | "zh";
};

const demoMemories = new Map<string, DemoMemory[]>();
const demoOrders = new Map<string, ReturnType<typeof createMockOrder>[]>();
const demoAccounts = new Map<string, DemoAccount>();

function demoOwnerKey(context: AssistantToolContext): string {
  return context.userId ?? context.conversationId;
}

function demoAccount(context: AssistantToolContext): DemoAccount {
  const key = demoOwnerKey(context);
  const current = demoAccounts.get(key);
  if (current) return current;

  const created: DemoAccount = {
    id: context.userId ?? "usr_demo",
    email: "studio@atlier.example",
    firstName: "Avery",
    lastName: "Stone",
    phone: null,
    preferredLocale: context.locale,
  };
  demoAccounts.set(key, created);
  return created;
}

function demoArtifact(input: {
  kind: "comparison" | "invoice";
  callId: string;
  format: "html" | "pdf";
}) {
  const id = `demo_${input.kind}_${input.callId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  return {
    id,
    kind: input.kind,
    format: input.format,
    status: "preview_only",
    downloadUrl: null,
    demo: true,
  };
}

export function createDemoAssistantToolTransport(): AssistantToolTransport {
  return async (request: AssistantToolRequest) => {
    if (!isAssistantToolName(request.name)) {
      return assistantToolFailure({
        toolName: request.name,
        callId: request.callId,
        mode: "demo",
        code: "TOOL_NOT_FOUND",
        message: `Unknown assistant tool: ${request.name}`,
      });
    }

    const name = request.name;
    const definition = getAssistantToolDefinition(name);
    if (!canRoleUseAssistantTool(request.context.role, definition)) {
      return assistantToolFailure({
        toolName: name,
        callId: request.callId,
        mode: "demo",
        code: "AUTHORIZATION_REQUIRED",
        message: `The ${name} tool requires the ${definition.minimumRole} role.`,
      });
    }
    const ownerKey = demoOwnerKey(request.context);

    switch (name) {
      case "place_mock_order": {
        const args = placeMockOrderInputSchema.parse(request.arguments);
        if (!args.confirmPayment) {
          return assistantToolFailure({
            toolName: name,
            callId: request.callId,
            mode: "demo",
            code: "CONFIRMATION_REQUIRED",
            message: "The mock order was not placed because confirmation is required.",
          });
        }

        const order = createMockOrder({
          items: request.context.cartItems,
          customer: {
            ...args.customer,
            apartment: args.customer.apartment ?? undefined,
          },
          locale: args.locale,
          orderId: `ATL-DEMO-${request.callId.slice(-8).toUpperCase()}`,
        });
        const orders = demoOrders.get(ownerKey) ?? [];
        demoOrders.set(ownerKey, [order, ...orders]);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: `Mock order ${order.id} is marked paid. No real payment was processed.`,
          data: { order },
        });
      }

      case "get_account": {
        getAccountInputSchema.parse(request.arguments);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "Loaded the demo account profile.",
          data: { account: demoAccount(request.context) },
        });
      }

      case "update_account": {
        const args = updateAccountInputSchema.parse(request.arguments);
        const current = demoAccount(request.context);
        const account: DemoAccount = {
          ...current,
          firstName: args.firstName ?? current.firstName,
          lastName: args.lastName ?? current.lastName,
          phone: args.phone ?? current.phone,
          preferredLocale: args.preferredLocale ?? current.preferredLocale,
        };
        demoAccounts.set(ownerKey, account);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "Updated the demo account profile.",
          data: { account },
        });
      }

      case "list_orders": {
        const args = listOrdersInputSchema.parse(request.arguments);
        const orders = (demoOrders.get(ownerKey) ?? []).slice(0, args.limit);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: orders.length
            ? `Found ${orders.length} demo order${orders.length === 1 ? "" : "s"}.`
            : "There are no demo orders yet.",
          data: { orders },
        });
      }

      case "get_order": {
        const args = getOrderInputSchema.parse(request.arguments);
        const order = (demoOrders.get(ownerKey) ?? []).find(
          (candidate) => candidate.id === args.orderId,
        );
        if (!order) {
          return assistantToolFailure({
            toolName: name,
            callId: request.callId,
            mode: "demo",
            code: "ORDER_NOT_FOUND",
            message: "That order was not found in this demo session.",
          });
        }
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: `Loaded order ${order.id}.`,
          data: { order },
        });
      }

      case "sign_out": {
        const args = signOutInputSchema.parse(request.arguments);
        if (!args.confirm) {
          return assistantToolFailure({
            toolName: name,
            callId: request.callId,
            mode: "demo",
            code: "CONFIRMATION_REQUIRED",
            message: "The demo session remains signed in.",
          });
        }
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "The demo sign-out flow completed.",
          data: { signedOut: true },
        });
      }

      case "remember_preference": {
        const args = rememberPreferenceInputSchema.parse(request.arguments);
        const memory: DemoMemory = {
          id: `mem_${request.callId.slice(-10)}`,
          kind: args.kind,
          content: args.content,
          productIds: args.productIds,
          createdAt: new Date().toISOString(),
        };
        const memories = demoMemories.get(ownerKey) ?? [];
        demoMemories.set(ownerKey, [memory, ...memories].slice(0, 50));
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "Saved that preference for this demo session.",
          data: { memory },
        });
      }

      case "recall_memories": {
        const args = recallMemoriesInputSchema.parse(request.arguments);
        const query = args.query?.toLocaleLowerCase() ?? null;
        const memories = (demoMemories.get(ownerKey) ?? [])
          .filter(
            (memory) => !args.kinds.length || args.kinds.includes(memory.kind),
          )
          .filter(
            (memory) =>
              !query || memory.content.toLocaleLowerCase().includes(query),
          )
          .slice(0, args.limit);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: `Recalled ${memories.length} demo memor${memories.length === 1 ? "y" : "ies"}.`,
          data: { memories },
        });
      }

      case "forget_preference": {
        const args = forgetPreferenceInputSchema.parse(request.arguments);
        if (!args.confirm) {
          return assistantToolFailure({
            toolName: name,
            callId: request.callId,
            mode: "demo",
            code: "CONFIRMATION_REQUIRED",
            message: "The memory was not deleted because confirmation is required.",
          });
        }
        const memories = demoMemories.get(ownerKey) ?? [];
        const next = memories.filter((memory) => memory.id !== args.memoryId);
        if (next.length === memories.length) {
          return assistantToolFailure({
            toolName: name,
            callId: request.callId,
            mode: "demo",
            code: "MEMORY_NOT_FOUND",
            message: "That memory was not found in this demo session.",
          });
        }
        demoMemories.set(ownerKey, next);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "Forgot that preference in this demo session.",
          data: { memoryId: args.memoryId, deleted: true },
        });
      }

      case "delegate_complex_request": {
        const args = delegateComplexRequestInputSchema.parse(request.arguments);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message:
            "The GPT-5.5 specialist is represented by a deterministic demo response because live OpenAI execution is unavailable.",
          data: {
            answer: `Demo specialist accepted the ${args.deliverable} request: ${args.request}`,
            deliverable: args.deliverable,
            productIds: args.productIds,
            orderId: args.orderId,
            historyIncluded: true,
            model: "gpt-5.5",
          },
        });
      }

      case "generate_comparison_report": {
        const args = generateComparisonReportInputSchema.parse(request.arguments);
        const artifact = demoArtifact({
          kind: "comparison",
          callId: request.callId,
          format: args.format,
        });
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "Created a demo comparison preview; no file was persisted.",
          data: { artifact, productIds: args.productIds, priorities: args.priorities },
        });
      }

      case "create_invoice_pdf": {
        const args = createInvoicePdfInputSchema.parse(request.arguments);
        const order = (demoOrders.get(ownerKey) ?? []).find(
          (candidate) => candidate.id === args.orderId,
        );
        if (!order) {
          return assistantToolFailure({
            toolName: name,
            callId: request.callId,
            mode: "demo",
            code: "ORDER_NOT_FOUND",
            message: "Place a demo order before creating its invoice.",
          });
        }
        const artifact = demoArtifact({
          kind: "invoice",
          callId: request.callId,
          format: "pdf",
        });
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: `Created a demo invoice preview for ${order.id}; no file was persisted.`,
          data: { artifact, orderId: order.id },
        });
      }

      case "submit_site_improvement": {
        const args = submitSiteImprovementInputSchema.parse(request.arguments);
        return assistantToolSuccess({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          message: "Queued the improvement in demo mode; no GitHub issue was written.",
          data: {
            mode: "queued",
            request: args.request,
            area: args.area,
            priority: args.priority,
            triageStatus: "queued",
          },
        });
      }

      default:
        return assistantToolFailure({
          toolName: name,
          callId: request.callId,
          mode: "demo",
          code: "DEMO_SERVER_TOOL_UNSUPPORTED",
          message: `${name} does not have a demo server implementation.`,
        });
    }
  };
}

export function getServerAssistantToolNames(): AssistantToolName[] {
  return Object.values(assistantToolRegistry)
    .filter((definition) => definition.runtime === "server")
    .map((definition) => definition.name as AssistantToolName);
}
