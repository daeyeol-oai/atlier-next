import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, RequestValidationError } from "@/lib/auth/request";
import { createOrderFromCart, type OrderDetail } from "@/lib/db/commerce";
import type { PostalAddress } from "@/lib/db/types";
import { validateCheckoutCustomer } from "@/lib/store/checkout";
import { normalizeStoreLocale } from "@/lib/store/locale";
import {
  attachGuestCartCookie,
  ORDER_RECEIPT_COOKIE,
  resolveCommerceIdentity,
} from "@/lib/store/server-identity";
import type { LocalizedProduct, MockOrder, StoreLocale } from "@/lib/store/types";

export const runtime = "nodejs";

const MAX_CHECKOUT_BODY_BYTES = 24 * 1024;
const CHECKOUT_RATE_LIMIT = 8;
const CHECKOUT_RATE_WINDOW_MS = 10 * 60 * 1_000;
const MAX_CHECKOUT_RATE_LIMIT_KEYS = 5_000;
const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/);

const checkoutSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            productId: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9_-]+$/),
            quantity: z.number().int().min(1).max(20),
          })
          .strict(),
      )
      .min(1)
      .max(30),
    customer: z
      .object({
        email: z.string().trim().email().max(254),
        firstName: z.string().trim().min(1).max(80),
        lastName: z.string().trim().min(1).max(80),
        address: z.string().trim().min(3).max(180),
        apartment: z.string().trim().max(100).optional(),
        city: z.string().trim().min(1).max(100),
        region: z.string().trim().min(1).max(100),
        postalCode: z.string().trim().min(2).max(24),
        country: z.string().trim().regex(/^[A-Z]{2}$/),
      })
      .strict(),
    locale: z.enum(["en", "ko", "zh"]).optional(),
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

type CheckoutRateEntry = { count: number; resetAt: number };
const checkoutRateLimitState = globalThis as typeof globalThis & {
  __atlierCheckoutRateLimits?: Map<string, CheckoutRateEntry>;
};
const checkoutRateLimits =
  checkoutRateLimitState.__atlierCheckoutRateLimits ??
  new Map<string, CheckoutRateEntry>();
checkoutRateLimitState.__atlierCheckoutRateLimits = checkoutRateLimits;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (!mockPaymentEnabled()) {
      return NextResponse.json(
        { error: "Mock checkout is not enabled." },
        { status: 503 },
      );
    }

    const body = checkoutSchema.parse(await readCheckoutBody(request));
    const headerIdempotencyKey = request.headers.get("idempotency-key")?.trim();
    const parsedIdempotencyKey = idempotencyKeySchema.safeParse(
      headerIdempotencyKey || body.idempotencyKey,
    );
    if (!parsedIdempotencyKey.success) {
      throw new RequestValidationError("A valid idempotency key is required.");
    }
    const idempotencyKey = parsedIdempotencyKey.data;

    validateCheckoutCustomer(body.customer);
    const locale = normalizeStoreLocale(body.locale);
    const resolved = await resolveCommerceIdentity(request);
    enforceCheckoutRateLimit(checkoutPrincipal(resolved.identity));

    const customer = body.customer;
    const shippingAddress: PostalAddress = {
      name: `${customer.firstName} ${customer.lastName}`.trim(),
      line1: customer.address,
      line2: customer.apartment || undefined,
      city: customer.city,
      region: customer.region,
      postalCode: customer.postalCode,
      country: customer.country,
    };
    const storedOrder = createOrderFromCart({
      identity: resolved.identity,
      userId: resolved.user?.id,
      email: customer.email,
      shippingAddress,
      locale,
      idempotencyKey,
      items: body.items,
    });

    const lines = storedOrder.items.map((item) => ({
      product: createReceiptProduct(item, locale, storedOrder.createdAt),
      quantity: item.quantity,
      lineTotalCents: item.totalCents,
    }));
    const order: MockOrder = {
      id: storedOrder.orderNumber,
      createdAt: storedOrder.createdAt,
      status: "paid",
      paymentMethod: "mock_card",
      customer,
      quote: {
        lines,
        currency: "USD",
        subtotalCents: storedOrder.subtotalCents,
        shippingCents: storedOrder.shippingCents,
        taxCents: storedOrder.taxCents,
        totalCents: storedOrder.totalCents,
      },
    };

    const response = attachGuestCartCookie(
      NextResponse.json({
        order,
        storedOrder,
        mockPayment: true,
        message: "Mock payment approved. No charge was made.",
      }),
      resolved.guestTokenToSet,
    );
    response.cookies.set(ORDER_RECEIPT_COOKIE, storedOrder.orderNumber, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
    return response;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Checkout details are incomplete or invalid." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout failed." },
      { status: error instanceof RequestValidationError ? error.status : 400 },
    );
  }
}

async function readCheckoutBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new RequestValidationError("Content-Type must be application/json.", 415);
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_CHECKOUT_BODY_BYTES) {
    throw new RequestValidationError("Checkout request is too large.", 413);
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_CHECKOUT_BODY_BYTES) {
    throw new RequestValidationError("Checkout request is too large.", 413);
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new RequestValidationError("Invalid JSON body.");
  }
}

function mockPaymentEnabled() {
  const configured = process.env.ENABLE_MOCK_PAYMENT?.trim().toLowerCase();
  if (process.env.NODE_ENV === "production") return configured === "true";
  return configured !== "false";
}

function checkoutPrincipal(identity: { userId?: string; guestToken?: string }) {
  if (identity.userId) return `user:${identity.userId}`;
  const guest = identity.guestToken ?? "anonymous";
  return `guest:${createHash("sha256").update(guest).digest("hex")}`;
}

function enforceCheckoutRateLimit(principal: string) {
  const now = Date.now();
  pruneCheckoutRateLimits(now);
  const current = checkoutRateLimits.get(principal);
  if (!current || current.resetAt <= now) {
    if (checkoutRateLimits.size >= MAX_CHECKOUT_RATE_LIMIT_KEYS) {
      throw new RequestValidationError(
        "Too many checkout attempts. Try again in a few minutes.",
        429,
      );
    }
    checkoutRateLimits.set(principal, {
      count: 1,
      resetAt: now + CHECKOUT_RATE_WINDOW_MS,
    });
    return;
  }
  if (current.count >= CHECKOUT_RATE_LIMIT) {
    throw new RequestValidationError(
      "Too many checkout attempts. Try again in a few minutes.",
      429,
    );
  }
  current.count += 1;
}

function pruneCheckoutRateLimits(now: number) {
  for (const [key, entry] of checkoutRateLimits) {
    if (entry.resetAt <= now) checkoutRateLimits.delete(key);
  }
}

function createReceiptProduct(
  item: OrderDetail["items"][number],
  locale: StoreLocale,
  createdAt: string,
): LocalizedProduct {
  const image = item.imageUrl || "/images/quiet-monograph-sideboard.png";
  const id = item.productId || item.id;
  return {
    id,
    slug: item.sku.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    sku: item.sku,
    category: "storage",
    categoryLabel: "",
    materialIds: [],
    material: [],
    priceCents: item.unitPriceCents,
    price: item.unitPriceCents / 100,
    currency: "USD",
    image,
    gallery: [image],
    imageAlt: item.name,
    dimensions: "",
    dimensionsSpec: { widthCm: 0, depthCm: 0, heightCm: 0 },
    leadTime: "",
    stock: item.quantity,
    status: "published",
    featured: false,
    newArrival: false,
    updatedAt: createdAt,
    locale,
    name: item.name,
    subtitle: item.sku,
    description: item.name,
    story: "",
    care: "",
    seoTitle: item.name,
    seoDescription: item.name,
  };
}
