import "server-only";

import { createHash } from "node:crypto";
import { getSessionTokenFromRequest, revokeSessionToken } from "@/lib/auth/session";
import { isOpenAIDemoMode } from "@/lib/ai/openai";
import {
  createOrderFromCart,
  getCart,
  getOrderForUser,
  listUserOrders,
  setCartItem,
  type OrderDetail,
} from "@/lib/db/commerce";
import { listMemories } from "@/lib/db/agent";
import { getDb } from "@/lib/db/client";
import { getProductById } from "@/lib/db/products";
import type { CartIdentity, SessionUser } from "@/lib/db/types";
import { getUserById, updateUserLocale } from "@/lib/db/users";
import { createImprovementSubmission } from "@/lib/github/improvements";
import type { StoreLocale } from "@/lib/store/types";
import { createComparisonNarrative, type DelegateRequest, type DelegateResult } from "./delegate";
import { enforceAssistantRateLimit } from "./rate-limit";
import { createComparisonReport } from "./artifacts/comparison";
import { createInvoicePdf } from "./artifacts/invoice";
import { persistGeneratedArtifact } from "./artifacts/store";
import {
  deleteAssistantMemory,
  getAssistantMemories,
  getNormalizedAssistantEvents,
  saveAssistantMemory,
} from "./persistence";
import {
  assistantToolFailure,
  assistantToolSuccess,
  type AssistantToolContext,
  type AssistantToolTransport,
} from "./tools/contracts";
import { isAssistantToolName } from "./tools/registry";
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
} from "./tools/schemas";

export type ServerAssistantEnvironment = {
  request: Request;
  user: SessionUser | null;
  commerceIdentity: CartIdentity;
  runDelegate: (input: {
    request: DelegateRequest;
    context: AssistantToolContext;
  }) => Promise<DelegateResult>;
};

const artifactToolCopy: Record<
  StoreLocale,
  {
    decisionPriorities: (priorities: string[]) => string;
    comparisonBrief: string;
    confirmFit: string;
    invoiceNote: string;
  }
> = {
  en: {
    decisionPriorities: (priorities) =>
      `Decision priorities: ${priorities.join(", ")}.`,
    comparisonBrief:
      "A factual comparison using the current catalog and the shopper's conversation context.",
    confirmFit: "Confirm fit against the room plan.",
    invoiceNote: "Mock payment record. No real payment processor was used.",
  },
  ko: {
    decisionPriorities: (priorities) =>
      `의사결정 우선순위: ${priorities.join(", ")}.`,
    comparisonBrief:
      "현재 카탈로그와 고객의 대화 맥락을 바탕으로 한 사실 중심 비교입니다.",
    confirmFit: "공간 배치도에 맞는지 확인하세요.",
    invoiceNote: "목업 결제 기록입니다. 실제 결제 처리기는 사용되지 않았습니다.",
  },
  zh: {
    decisionPriorities: (priorities) =>
      `决策重点：${priorities.join("、")}。`,
    comparisonBrief: "基于当前商品目录和顾客对话背景的客观对比。",
    confirmFit: "请根据空间布局确认是否合适。",
    invoiceNote: "这是模拟付款记录，未使用真实支付处理服务。",
  },
};

function resultMode() {
  return isOpenAIDemoMode() ? ("demo" as const) : ("live" as const);
}

function requireUser(
  user: SessionUser | null,
  toolName: string,
  callId: string,
) {
  if (user) return user;
  return assistantToolFailure({
    toolName,
    callId,
    mode: resultMode(),
    code: "AUTHENTICATION_REQUIRED",
    message: "Sign in is required for this request.",
  });
}

function orderSummary(order: OrderDetail) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    taxCents: order.taxCents,
    totalCents: order.totalCents,
    items: order.items,
    createdAt: order.createdAt,
  };
}

function matchesOrderStatus(order: OrderDetail, status: string) {
  if (status === "all") return true;
  if (status === "paid") return order.paymentStatus === "PAID";
  if (status === "processing") return order.status === "PROCESSING";
  if (status === "cancelled") return order.status === "CANCELLED";
  if (status === "shipped" || status === "delivered") {
    return order.status === "FULFILLED";
  }
  return false;
}

function memoryValue(memory: ReturnType<typeof getAssistantMemories>[number]) {
  if (!memory.value || typeof memory.value !== "object") return null;
  const value = memory.value as {
    kind?: unknown;
    content?: unknown;
    productIds?: unknown;
  };
  if (typeof value.kind !== "string" || typeof value.content !== "string") {
    return null;
  }
  return {
    id: memory.id,
    kind: value.kind,
    content: value.content,
    productIds: Array.isArray(value.productIds)
      ? value.productIds.filter((id): id is string => typeof id === "string")
      : [],
    updatedAt: memory.updatedAt,
  };
}

function getAssistantAccount(userId: string) {
  const account = getUserById(userId);
  if (!account) return null;

  const phoneMemory = listMemories(userId, "ACCOUNT").find(
    (memory) => memory.key === "phone",
  );
  const value =
    phoneMemory?.value && typeof phoneMemory.value === "object"
      ? (phoneMemory.value as { phone?: unknown })
      : null;

  return {
    ...account,
    phone: typeof value?.phone === "string" ? value.phone : null,
  };
}

export function createServerAssistantToolTransport(
  environment: ServerAssistantEnvironment,
): AssistantToolTransport {
  return async (request) => {
    const { name, callId, context } = request;
    const mode = resultMode();
    if (!isAssistantToolName(name)) {
      return assistantToolFailure({
        toolName: name,
        callId,
        mode,
        code: "TOOL_NOT_FOUND",
        message: `Unknown assistant tool: ${name}`,
      });
    }

    switch (name) {
      case "place_mock_order": {
        const args = placeMockOrderInputSchema.parse(request.arguments);
        if (!args.confirmPayment) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "CONFIRMATION_REQUIRED",
            message: "Confirm the displayed mock total before placing the order.",
          });
        }

        const submittedIds = new Set(context.cartItems.map((item) => item.productId));
        const currentCart = getCart(environment.commerceIdentity, args.locale);
        for (const line of currentCart.items) {
          if (!submittedIds.has(line.productId)) {
            setCartItem(environment.commerceIdentity, line.productId, 0, args.locale);
          }
        }
        for (const item of context.cartItems) {
          setCartItem(
            environment.commerceIdentity,
            item.productId,
            item.quantity,
            args.locale,
          );
        }

        const customer = args.customer;
        const order = createOrderFromCart({
          identity: environment.commerceIdentity,
          userId: environment.user?.id ?? null,
          email: customer.email,
          shippingAddress: {
            name: `${customer.firstName} ${customer.lastName}`.trim(),
            line1: customer.address,
            line2: customer.apartment ?? undefined,
            city: customer.city,
            region: customer.region,
            postalCode: customer.postalCode,
            country: customer.country,
          },
          locale: args.locale,
          idempotencyKey: `assistant:${callId}`,
        });
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: `Mock order ${order.orderNumber} was placed. No real payment was processed.`,
          data: { order: orderSummary(order), mockPayment: true },
        });
      }

      case "get_account": {
        getAccountInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const account = getAssistantAccount(user.id);
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: "Account summary retrieved.",
          data: { account },
        });
      }

      case "update_account": {
        const args = updateAccountInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const current = getUserById(user.id);
        if (!current) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "ACCOUNT_NOT_FOUND",
            message: "The account no longer exists.",
          });
        }
        const nameParts = current.name.trim().split(/\s+/);
        const firstName = args.firstName ?? nameParts[0] ?? current.name;
        const lastName = args.lastName ?? nameParts.slice(1).join(" ");
        const displayName = `${firstName} ${lastName}`.trim();
        getDb()
          .prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?")
          .run(displayName, new Date().toISOString(), user.id);
        if (args.preferredLocale) updateUserLocale(user.id, args.preferredLocale);
        if (args.phone) {
          saveAssistantMemory({
            userId: user.id,
            scope: "ACCOUNT",
            key: "phone",
            value: { phone: args.phone },
          });
        }
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: "Account preferences updated.",
          data: { account: getAssistantAccount(user.id) },
        });
      }

      case "list_orders": {
        const args = listOrdersInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const orders = listUserOrders(user.id)
          .filter((order) => matchesOrderStatus(order, args.status))
          .slice(0, args.limit)
          .map(orderSummary);
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: `Retrieved ${orders.length} order${orders.length === 1 ? "" : "s"}.`,
          data: { orders },
        });
      }

      case "get_order": {
        const args = getOrderInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const order = getOrderForUser(args.orderId, user.id);
        if (!order) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "ORDER_NOT_FOUND",
            message: "That order was not found for this account.",
          });
        }
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: `Retrieved order ${order.orderNumber}.`,
          data: { order: orderSummary(order) },
        });
      }

      case "sign_out": {
        const args = signOutInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        if (!args.confirm) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "CONFIRMATION_REQUIRED",
            message: "Confirm before signing out.",
          });
        }
        const token = getSessionTokenFromRequest(environment.request);
        if (token) revokeSessionToken(token);
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: "You have been signed out.",
          data: { clearSessionCookie: true },
        });
      }

      case "remember_preference": {
        const args = rememberPreferenceInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const hash = createHash("sha256")
          .update(`${args.kind}:${args.content}`)
          .digest("hex")
          .slice(0, 20);
        const memory = saveAssistantMemory({
          userId: user.id,
          scope: "SHOPPING",
          key: `${args.kind}:${hash}`,
          value: args,
        });
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: "I will remember that for future shopping conversations.",
          data: { memory: memoryValue(memory) },
        });
      }

      case "recall_memories": {
        const args = recallMemoriesInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const query = args.query?.toLocaleLowerCase() ?? null;
        const memories = getAssistantMemories(user.id)
          .map(memoryValue)
          .filter((memory): memory is NonNullable<typeof memory> => Boolean(memory))
          .filter((memory) => !args.kinds.length || args.kinds.includes(memory.kind as never))
          .filter(
            (memory) =>
              !query ||
              `${memory.content} ${memory.productIds.join(" ")}`
                .toLocaleLowerCase()
                .includes(query),
          )
          .slice(0, args.limit);
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: memories.length
            ? `Recalled ${memories.length} relevant memor${memories.length === 1 ? "y" : "ies"}.`
            : "No relevant durable memories were found.",
          data: { memories },
        });
      }

      case "forget_preference": {
        const args = forgetPreferenceInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        if (!args.confirm) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "CONFIRMATION_REQUIRED",
            message: "Confirm before deleting this memory.",
          });
        }
        const deleted = deleteAssistantMemory(user.id, args.memoryId);
        return deleted
          ? assistantToolSuccess({
              toolName: name,
              callId,
              mode,
              message: "That memory was deleted.",
              data: { memoryId: args.memoryId },
            })
          : assistantToolFailure({
              toolName: name,
              callId,
              mode,
              code: "MEMORY_NOT_FOUND",
              message: "That memory was not found for this account.",
            });
      }

      case "delegate_complex_request": {
        const args = delegateComplexRequestInputSchema.parse(request.arguments);
        const delegated = await environment.runDelegate({ request: args, context });
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: delegated.message,
          data: delegated,
        });
      }

      case "generate_comparison_report": {
        const args = generateComparisonReportInputSchema.parse(request.arguments);
        const copy = artifactToolCopy[args.locale];
        const products = args.productIds.flatMap((id) => {
          const product = getProductById(id, args.locale);
          if (!product) return [];
          if (context.role !== "admin" && product.status !== "PUBLISHED") return [];
          return [product];
        });
        if (products.length !== args.productIds.length) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "PRODUCT_NOT_FOUND",
            message: "One or more products are unavailable for comparison.",
          });
        }
        const events = getNormalizedAssistantEvents(context.conversationId);
        const memories = environment.user
          ? getAssistantMemories(environment.user.id)
          : [];
        const narrative = await createComparisonNarrative({
          products,
          priorities: args.priorities,
          locale: args.locale,
          events,
          memories,
        });
        const narrativeById = new Map(
          narrative.candidates.map((candidate) => [candidate.productId, candidate]),
        );
        const title =
          args.title ??
          ({
            en: "A considered comparison",
            ko: "신중한 가구 비교",
            zh: "审慎的家具对比",
          } as const)[args.locale];
        const artifact = await createComparisonReport({
          conversationId: context.conversationId,
          title,
          createdAt: new Date().toISOString(),
          currency: products[0]?.currency ?? "USD",
          brief: args.priorities.length
            ? copy.decisionPriorities(args.priorities)
            : copy.comparisonBrief,
          candidates: products.map((product) => {
            const candidate = narrativeById.get(product.id);
            return {
              productId: product.id,
              name: product.name,
              priceCents: product.priceCents,
              materials: product.materials,
              strengths: candidate?.strengths ?? [],
              tradeoffs: candidate?.tradeoffs ?? [],
              bestFor: candidate?.bestFor ?? copy.confirmFit,
            };
          }),
          recommendation: narrative.recommendation,
          caveats: narrative.caveats,
          format: args.format,
          locale: args.locale,
        });
        const stored = await persistGeneratedArtifact({
          artifact,
          userId: environment.user?.id ?? null,
        });
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: `Created ${stored.title}.`,
          data: { artifact: stored },
        });
      }

      case "create_invoice_pdf": {
        const args = createInvoicePdfInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        const order = getOrderForUser(args.orderId, user.id);
        if (!order) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "ORDER_NOT_FOUND",
            message: "That order was not found for this account.",
          });
        }
        const billingAddress = order.billingAddress ?? order.shippingAddress;
        const artifact = await createInvoicePdf({
          conversationId: context.conversationId,
          invoiceNumber: order.orderNumber,
          issuedAt: order.createdAt,
          currency: order.currency,
          customerName: billingAddress.name,
          customerEmail: order.email,
          billingAddress: [
            billingAddress.line1,
            billingAddress.line2,
            [billingAddress.city, billingAddress.region, billingAddress.postalCode]
              .filter(Boolean)
              .join(", "),
            billingAddress.country,
          ].filter((line): line is string => Boolean(line)),
          lines: order.items.map((item) => ({
            productId: item.productId ?? undefined,
            name: item.name,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
          })),
          shippingCents: order.shippingCents,
          taxCents: order.taxCents,
          includeTaxBreakdown: args.includeTaxBreakdown,
          notes: artifactToolCopy[args.locale].invoiceNote,
          locale: args.locale,
        });
        const stored = await persistGeneratedArtifact({
          artifact,
          userId: user.id,
          orderId: order.id,
        });
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message: `Invoice ${order.orderNumber} is ready to download.`,
          data: { artifact: stored },
        });
      }

      case "submit_site_improvement": {
        const args = submitSiteImprovementInputSchema.parse(request.arguments);
        const user = requireUser(environment.user, name, callId);
        if (!("id" in user)) return user;
        if (user.role !== "ADMIN") {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "ADMIN_REQUIRED",
            message: "Administrator access is required.",
          });
        }
        if (!args.confirm) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "CONFIRMATION_REQUIRED",
            message: "Confirm before creating or queuing the GitHub issue.",
          });
        }
        enforceAssistantRateLimit(
          environment.request,
          "improvement",
          user.id,
          { limit: 8 },
        );
        const prompt = [
          args.request,
          "",
          `Area: ${args.area}`,
          `Priority: ${args.priority}`,
        ].join("\n");
        const idempotencyKey = createHash("sha256")
          .update(`${user.id}:${prompt}`)
          .digest("hex");
        const submission = await createImprovementSubmission({
          createdBy: user.id,
          prompt,
          idempotencyKey,
        });
        return assistantToolSuccess({
          toolName: name,
          callId,
          mode,
          message:
            submission.delivery.mode === "github"
              ? "The improvement issue was created and queued for specification triage."
              : "The improvement was saved and will sync when GitHub credentials are available.",
          data: submission,
        });
      }

      default:
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "SERVER_TOOL_UNSUPPORTED",
          message: `${name} is not a server-executed assistant tool.`,
        });
    }
  };
}
