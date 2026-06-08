import { z } from "zod";

import type {
  AssistantToolProfile,
  AssistantToolRole,
  AssistantToolRuntime,
  AssistantToolSideEffect,
} from "./contracts";
import {
  clearCartInputSchema,
  compareProductsInputSchema,
  createInvoicePdfInputSchema,
  delegateComplexRequestInputSchema,
  forgetPreferenceInputSchema,
  generateComparisonReportInputSchema,
  getAccountInputSchema,
  getCartInputSchema,
  getOrderInputSchema,
  getProductInputSchema,
  getWishlistInputSchema,
  listOrdersInputSchema,
  navigateStoreInputSchema,
  placeMockOrderInputSchema,
  recallMemoriesInputSchema,
  rememberPreferenceInputSchema,
  searchProductsInputSchema,
  setCartItemInputSchema,
  setLocaleInputSchema,
  setWishlistItemInputSchema,
  signOutInputSchema,
  startCheckoutInputSchema,
  submitSiteImprovementInputSchema,
  updateAccountInputSchema,
} from "./schemas";

type AnyObjectSchema = z.ZodObject<z.ZodRawShape>;

export type AssistantToolDefinition<
  TSchema extends AnyObjectSchema = AnyObjectSchema,
> = {
  name: string;
  title: string;
  description: string;
  category:
    | "discovery"
    | "navigation"
    | "cart"
    | "wishlist"
    | "checkout"
    | "account"
    | "memory"
    | "delegation"
    | "artifact"
    | "admin";
  inputSchema: TSchema;
  runtime: AssistantToolRuntime;
  minimumRole: AssistantToolRole;
  sideEffect: AssistantToolSideEffect;
  requiresConfirmation: boolean;
  profiles: readonly AssistantToolProfile[];
  deferInResponses: boolean;
  availableInDemo: boolean;
};

function defineTool<TSchema extends AnyObjectSchema>(
  definition: AssistantToolDefinition<TSchema>,
): AssistantToolDefinition<TSchema> {
  return definition;
}

export const assistantToolRegistry = {
  search_products: defineTool({
    name: "search_products",
    title: "Search the collection",
    description:
      "Search and filter ATLIER furniture. Use this before recommending products when the user gives a room, category, material, budget, or style requirement. Returns localized catalog facts and canonical product IDs; never invent products.",
    category: "discovery",
    inputSchema: searchProductsInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  get_product: defineTool({
    name: "get_product",
    title: "Get product details",
    description:
      "Retrieve one product by a canonical ID or slug. Use it before making exact claims about price, dimensions, stock, material, lead time, or product story.",
    category: "discovery",
    inputSchema: getProductInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  compare_products: defineTool({
    name: "compare_products",
    title: "Compare products",
    description:
      "Return a structured side-by-side comparison for two to four catalog products. Use for quick factual comparisons; use generate_comparison_report when the user requests a downloadable or detailed decision document.",
    category: "discovery",
    inputSchema: compareProductsInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  navigate_store: defineTool({
    name: "navigate_store",
    title: "Open a storefront view",
    description:
      "Navigate the shopper to a storefront, product, cart, wishlist, checkout, authentication, account, or orders view. Use only when moving the interface helps complete the user's explicit request.",
    category: "navigation",
    inputSchema: navigateStoreInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "local_state",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  set_store_locale: defineTool({
    name: "set_store_locale",
    title: "Change storefront language",
    description:
      "Change the storefront language to English, Korean, or Simplified Chinese. English is the default. Use when the user asks to switch languages.",
    category: "navigation",
    inputSchema: setLocaleInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "local_state",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  get_cart: defineTool({
    name: "get_cart",
    title: "Review the cart",
    description:
      "Read the current cart and calculate the canonical subtotal, mock tax, shipping, and total. Use before discussing totals or checkout readiness.",
    category: "cart",
    inputSchema: getCartInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  set_cart_item: defineTool({
    name: "set_cart_item",
    title: "Update a cart item",
    description:
      "Add, increment, set, or remove one catalog product in the cart. Use canonical product IDs from catalog tools. Setting quantity to zero removes the line; stock and the ten-item cap are enforced by code.",
    category: "cart",
    inputSchema: setCartItemInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "local_state",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  clear_cart: defineTool({
    name: "clear_cart",
    title: "Clear the cart",
    description:
      "Remove every item from the cart. This is destructive local state: call only after explicit user confirmation and pass confirm=true.",
    category: "cart",
    inputSchema: clearCartInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "local_state",
    requiresConfirmation: true,
    profiles: ["realtime", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  get_wishlist: defineTool({
    name: "get_wishlist",
    title: "Review saved pieces",
    description:
      "Read the shopper's locally saved products with current localized catalog details.",
    category: "wishlist",
    inputSchema: getWishlistInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  set_wishlist_item: defineTool({
    name: "set_wishlist_item",
    title: "Save or remove a piece",
    description:
      "Save one catalog product to the wishlist or remove it. Use a canonical product ID returned by catalog tools.",
    category: "wishlist",
    inputSchema: setWishlistItemInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "local_state",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  start_checkout: defineTool({
    name: "start_checkout",
    title: "Start checkout",
    description:
      "Validate that the cart contains purchasable items and open the mock checkout interface. This does not place or charge an order.",
    category: "checkout",
    inputSchema: startCheckoutInputSchema,
    runtime: "client",
    minimumRole: "public",
    sideEffect: "local_state",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  place_mock_order: defineTool({
    name: "place_mock_order",
    title: "Place a mock order",
    description:
      "Create a paid mock-card order from the current server-validated cart and shipping contact. No real payment is processed. Call only after the user confirms the displayed total and asks to place the order; pass confirmPayment=true.",
    category: "checkout",
    inputSchema: placeMockOrderInputSchema,
    runtime: "server",
    minimumRole: "public",
    sideEffect: "order_write",
    requiresConfirmation: true,
    profiles: ["realtime", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  get_account: defineTool({
    name: "get_account",
    title: "Get account summary",
    description:
      "Read the authenticated shopper's account summary and preferences. Do not call for an anonymous shopper; navigate to sign in instead.",
    category: "account",
    inputSchema: getAccountInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  update_account: defineTool({
    name: "update_account",
    title: "Update account profile",
    description:
      "Update explicit profile fields for the authenticated shopper. Null fields are left unchanged. Never ask for or accept passwords in this tool.",
    category: "account",
    inputSchema: updateAccountInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "account_write",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  list_orders: defineTool({
    name: "list_orders",
    title: "List order history",
    description:
      "List recent orders for the authenticated shopper. Use this to identify an order ID before looking up details or creating an invoice.",
    category: "account",
    inputSchema: listOrdersInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  get_order: defineTool({
    name: "get_order",
    title: "Get order details",
    description:
      "Retrieve one order owned by the authenticated shopper. Use the exact order ID from order history or a user-provided invoice.",
    category: "account",
    inputSchema: getOrderInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  sign_out: defineTool({
    name: "sign_out",
    title: "Sign out",
    description:
      "End the authenticated browser session. Call only after the user explicitly asks to sign out and pass confirm=true.",
    category: "account",
    inputSchema: signOutInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "account_write",
    requiresConfirmation: true,
    profiles: ["realtime", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  remember_preference: defineTool({
    name: "remember_preference",
    title: "Remember a durable preference",
    description:
      "Persist a concise preference, constraint, project fact, or delivery requirement for future conversations. Use only when the user explicitly asks to remember it or clearly states a durable preference; do not store secrets, payment data, passwords, or highly sensitive information.",
    category: "memory",
    inputSchema: rememberPreferenceInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "account_write",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  recall_memories: defineTool({
    name: "recall_memories",
    title: "Recall relevant preferences",
    description:
      "Retrieve relevant durable preferences and constraints for the authenticated shopper. Use before a personalized recommendation or complex delegated task when prior context could materially improve the answer.",
    category: "memory",
    inputSchema: recallMemoriesInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  forget_preference: defineTool({
    name: "forget_preference",
    title: "Forget a saved preference",
    description:
      "Delete one durable memory by the ID returned from recall_memories. This is irreversible: use only after the user explicitly asks to forget it and pass confirm=true.",
    category: "memory",
    inputSchema: forgetPreferenceInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "account_write",
    requiresConfirmation: true,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  delegate_complex_request: defineTool({
    name: "delegate_complex_request",
    title: "Ask the GPT-5.5 specialist",
    description:
      "Delegate a complex, multi-step request to the server-side GPT-5.5 Agents SDK specialist. The server automatically supplies the normalized Realtime transcript, prior tool calls and outputs, durable memories, and authenticated context. Use for nuanced planning, synthesis, calculations, or document work; do not restate hidden history in the arguments.",
    category: "delegation",
    inputSchema: delegateComplexRequestInputSchema,
    runtime: "server",
    minimumRole: "public",
    sideEffect: "none",
    requiresConfirmation: false,
    profiles: ["realtime", "admin"],
    deferInResponses: false,
    availableInDemo: true,
  }),
  generate_comparison_report: defineTool({
    name: "generate_comparison_report",
    title: "Create a comparison report",
    description:
      "Create a detailed HTML or PDF comparison artifact for two to six catalog products. The server-side GPT-5.5 specialist receives the complete conversation and tool history so the report can reflect the shopper's stated priorities.",
    category: "artifact",
    inputSchema: generateComparisonReportInputSchema,
    runtime: "server",
    minimumRole: "public",
    sideEffect: "artifact_write",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  create_invoice_pdf: defineTool({
    name: "create_invoice_pdf",
    title: "Create an invoice PDF",
    description:
      "Generate a deterministic downloadable PDF invoice for an order owned by the authenticated shopper. This reads canonical order totals; it never changes payment or order status.",
    category: "artifact",
    inputSchema: createInvoicePdfInputSchema,
    runtime: "server",
    minimumRole: "user",
    sideEffect: "artifact_write",
    requiresConfirmation: false,
    profiles: ["realtime", "delegate", "admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
  submit_site_improvement: defineTool({
    name: "submit_site_improvement",
    title: "Submit a site improvement",
    description:
      "Create or queue a deduplicated GitHub issue from an administrator's natural-language site improvement request. Automated triage later expands the issue into an implementation-ready specification.",
    category: "admin",
    inputSchema: submitSiteImprovementInputSchema,
    runtime: "server",
    minimumRole: "admin",
    sideEffect: "external_write",
    requiresConfirmation: true,
    profiles: ["admin"],
    deferInResponses: true,
    availableInDemo: true,
  }),
} as const;

export type AssistantToolName = keyof typeof assistantToolRegistry;
export type AssistantToolInput<TName extends AssistantToolName> = z.infer<
  (typeof assistantToolRegistry)[TName]["inputSchema"]
>;

export const assistantToolNames = Object.freeze(
  Object.keys(assistantToolRegistry) as AssistantToolName[],
);

const roleRank: Record<AssistantToolRole, number> = {
  public: 0,
  user: 1,
  admin: 2,
};

export function canRoleUseAssistantTool(
  role: AssistantToolRole,
  definition: AssistantToolDefinition,
): boolean {
  return roleRank[role] >= roleRank[definition.minimumRole];
}

export function isAssistantToolName(value: string): value is AssistantToolName {
  return Object.hasOwn(assistantToolRegistry, value);
}

export function getAssistantToolDefinition<TName extends AssistantToolName>(
  name: TName,
): (typeof assistantToolRegistry)[TName] {
  return assistantToolRegistry[name];
}

export function parseAssistantToolInput<TName extends AssistantToolName>(
  name: TName,
  input: unknown,
): AssistantToolInput<TName> {
  return assistantToolRegistry[name].inputSchema.parse(input) as AssistantToolInput<TName>;
}

export function getAssistantToolDefinitions(options: {
  profile: AssistantToolProfile;
  role: AssistantToolRole;
  runtime?: AssistantToolRuntime;
  includeDeferred?: boolean;
}): AssistantToolDefinition[] {
  const includeDeferred = options.includeDeferred ?? true;

  return assistantToolNames
    .map((name) => assistantToolRegistry[name])
    .filter((definition) => definition.profiles.includes(options.profile))
    .filter((definition) => canRoleUseAssistantTool(options.role, definition))
    .filter(
      (definition) => !options.runtime || definition.runtime === options.runtime,
    )
    .filter((definition) => includeDeferred || !definition.deferInResponses);
}

export type OpenAIFunctionToolDefinition = {
  type: "function";
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  strict: true;
};

export function toOpenAIFunctionToolDefinition(
  definition: AssistantToolDefinition,
): OpenAIFunctionToolDefinition {
  const jsonSchema = z.toJSONSchema(definition.inputSchema) as Record<
    string,
    unknown
  >;
  const parameters = { ...jsonSchema };
  delete parameters.$schema;

  return {
    type: "function",
    name: definition.name,
    description: definition.description,
    parameters,
    strict: true,
  };
}

export function getOpenAIFunctionToolDefinitions(options: {
  profile: AssistantToolProfile;
  role: AssistantToolRole;
  runtime?: AssistantToolRuntime;
  includeDeferred?: boolean;
}): OpenAIFunctionToolDefinition[] {
  return getAssistantToolDefinitions(options).map(
    toOpenAIFunctionToolDefinition,
  );
}
