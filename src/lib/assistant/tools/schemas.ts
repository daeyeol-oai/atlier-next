import { z } from "zod";

export const storeLocaleSchema = z
  .enum(["en", "ko", "zh"])
  .describe("Storefront language. English is the default.");

export const productCategorySchema = z.enum([
  "all",
  "seating",
  "tables",
  "storage",
  "lighting",
]);

const nullableShortText = (description: string, max = 240) =>
  z.string().trim().min(1).max(max).nullable().describe(description);

const productReferenceSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .describe("A product ID or canonical product slug returned by catalog tools.");

export const searchProductsInputSchema = z
  .object({
    query: nullableShortText(
      "Natural-language search phrase, or null to browse without keywords.",
      160,
    ),
    category: productCategorySchema.describe(
      "Product category, or all to search the complete collection.",
    ),
    materials: z
      .array(z.string().trim().min(1).max(80))
      .max(8)
      .describe("Preferred material terms. Use an empty array when unrestricted."),
    minPriceCents: z
      .number()
      .int()
      .nonnegative()
      .max(100_000_000)
      .nullable()
      .describe("Minimum unit price in USD cents, or null."),
    maxPriceCents: z
      .number()
      .int()
      .nonnegative()
      .max(100_000_000)
      .nullable()
      .describe("Maximum unit price in USD cents, or null."),
    sort: z
      .enum(["featured", "price_asc", "price_desc", "name"])
      .describe("Result ordering."),
    limit: z.number().int().min(1).max(24).describe("Maximum result count."),
    locale: storeLocaleSchema,
  })
  .strict();

export const getProductInputSchema = z
  .object({
    product: productReferenceSchema,
    locale: storeLocaleSchema,
  })
  .strict();

export const compareProductsInputSchema = z
  .object({
    products: z
      .array(productReferenceSchema)
      .min(2)
      .max(4)
      .describe("Two to four unique product IDs or slugs."),
    locale: storeLocaleSchema,
  })
  .strict();

export const navigateStoreInputSchema = z
  .object({
    destination: z
      .enum([
        "home",
        "shop",
        "product",
        "cart",
        "wishlist",
        "checkout",
        "account",
        "orders",
        "sign_in",
        "sign_up",
      ])
      .describe("Storefront destination."),
    productSlug: nullableShortText(
      "Required only when destination is product; otherwise null.",
      160,
    ),
    locale: storeLocaleSchema,
  })
  .strict();

export const setLocaleInputSchema = z
  .object({
    locale: storeLocaleSchema,
  })
  .strict();

export const getCartInputSchema = z
  .object({
    locale: storeLocaleSchema,
  })
  .strict();

export const setCartItemInputSchema = z
  .object({
    productId: z.string().trim().min(1).max(160),
    operation: z
      .enum(["increment", "set"])
      .describe(
        "increment adds quantity to the current line; set replaces it. A set quantity of zero removes the line.",
      ),
    quantity: z.number().int().min(0).max(10),
    locale: storeLocaleSchema,
  })
  .strict();

export const clearCartInputSchema = z
  .object({
    confirm: z
      .boolean()
      .describe("True only after the user explicitly confirms clearing the cart."),
    locale: storeLocaleSchema,
  })
  .strict();

export const getWishlistInputSchema = z
  .object({
    locale: storeLocaleSchema,
  })
  .strict();

export const setWishlistItemInputSchema = z
  .object({
    productId: z.string().trim().min(1).max(160),
    saved: z
      .boolean()
      .describe("True to save the product, false to remove it."),
    locale: storeLocaleSchema,
  })
  .strict();

export const startCheckoutInputSchema = z
  .object({
    locale: storeLocaleSchema,
  })
  .strict();

const checkoutCustomerSchema = z
  .object({
    email: z.string().email().max(320),
    firstName: z.string().trim().min(1).max(100),
    lastName: z.string().trim().min(1).max(100),
    address: z.string().trim().min(1).max(240),
    apartment: z.string().trim().max(120).nullable(),
    city: z.string().trim().min(1).max(120),
    region: z.string().trim().min(1).max(120),
    postalCode: z.string().trim().min(1).max(40),
    country: z.string().trim().min(2).max(120),
  })
  .strict();

export const placeMockOrderInputSchema = z
  .object({
    customer: checkoutCustomerSchema,
    confirmPayment: z
      .boolean()
      .describe(
        "True only after the user confirms the displayed mock total and asks to place the order.",
      ),
    locale: storeLocaleSchema,
  })
  .strict();

export const getAccountInputSchema = z
  .object({
    locale: storeLocaleSchema,
  })
  .strict();

export const updateAccountInputSchema = z
  .object({
    firstName: nullableShortText("Replacement first name, or null to keep it.", 100),
    lastName: nullableShortText("Replacement last name, or null to keep it.", 100),
    phone: nullableShortText("Replacement phone number, or null to keep it.", 40),
    preferredLocale: storeLocaleSchema
      .nullable()
      .describe("Replacement preferred locale, or null to keep it."),
  })
  .strict();

export const listOrdersInputSchema = z
  .object({
    status: z
      .enum(["all", "paid", "processing", "shipped", "delivered", "cancelled"])
      .describe("Order status filter."),
    limit: z.number().int().min(1).max(50),
    locale: storeLocaleSchema,
  })
  .strict();

export const getOrderInputSchema = z
  .object({
    orderId: z.string().trim().min(1).max(160),
    locale: storeLocaleSchema,
  })
  .strict();

export const signOutInputSchema = z
  .object({
    confirm: z
      .boolean()
      .describe("True only after the user explicitly confirms signing out."),
  })
  .strict();

export const rememberPreferenceInputSchema = z
  .object({
    kind: z.enum(["preference", "constraint", "project", "delivery"]),
    content: z
      .string()
      .trim()
      .min(3)
      .max(1_000)
      .describe("A concise, durable fact the user asked the assistant to remember."),
    productIds: z
      .array(z.string().trim().min(1).max(160))
      .max(12)
      .describe("Related product IDs, or an empty array."),
  })
  .strict();

export const recallMemoriesInputSchema = z
  .object({
    query: nullableShortText(
      "Semantic lookup phrase, or null to retrieve the most relevant recent memories.",
      240,
    ),
    kinds: z
      .array(z.enum(["preference", "constraint", "project", "delivery"]))
      .max(4)
      .describe("Memory kinds to include, or an empty array for all kinds."),
    limit: z.number().int().min(1).max(20),
  })
  .strict();

export const forgetPreferenceInputSchema = z
  .object({
    memoryId: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .describe("Memory ID returned by recall_memories."),
    confirm: z
      .boolean()
      .describe("True only after the user explicitly asks to forget this memory."),
  })
  .strict();

export const delegateComplexRequestInputSchema = z
  .object({
    request: z
      .string()
      .trim()
      .min(10)
      .max(8_000)
      .describe("The complex user request to delegate to the GPT-5.5 agent."),
    deliverable: z.enum([
      "answer",
      "shopping_plan",
      "comparison",
      "invoice",
      "report",
    ]),
    productIds: z.array(z.string().trim().min(1).max(160)).max(12),
    orderId: nullableShortText("Related order ID, or null.", 160),
    urgency: z.enum(["interactive", "thorough"]),
  })
  .strict();

export const generateComparisonReportInputSchema = z
  .object({
    productIds: z.array(z.string().trim().min(1).max(160)).min(2).max(6),
    title: nullableShortText("Optional report title, or null.", 180),
    priorities: z
      .array(z.string().trim().min(1).max(120))
      .max(8)
      .describe("Decision criteria such as size, material, budget, or lead time."),
    format: z.enum(["html", "pdf"]),
    locale: storeLocaleSchema,
  })
  .strict();

export const createInvoicePdfInputSchema = z
  .object({
    orderId: z.string().trim().min(1).max(160),
    includeTaxBreakdown: z.boolean(),
    locale: storeLocaleSchema,
  })
  .strict();

export const submitSiteImprovementInputSchema = z
  .object({
    request: z
      .string()
      .trim()
      .min(10)
      .max(8_000)
      .describe("Natural-language site improvement request from an administrator."),
    area: z.enum([
      "storefront",
      "catalog",
      "checkout",
      "account",
      "assistant",
      "admin",
      "performance",
      "accessibility",
      "other",
    ]),
    priority: z.enum(["low", "medium", "high", "urgent"]),
    confirm: z
      .boolean()
      .describe(
        "True only after the administrator explicitly asks to create or queue the GitHub issue.",
      ),
  })
  .strict();
