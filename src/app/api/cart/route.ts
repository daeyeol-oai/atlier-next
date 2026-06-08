import { NextResponse } from "next/server";
import { assertSameOrigin, RequestValidationError } from "@/lib/auth/request";
import { getCartIfExists, removeCartItem, setCartItem } from "@/lib/db/commerce";
import { normalizeStoreLocale } from "@/lib/store/locale";
import {
  attachGuestCartCookie,
  resolveCommerceIdentity,
} from "@/lib/store/server-identity";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const locale = normalizeStoreLocale(new URL(request.url).searchParams.get("locale"));
    const resolved = await resolveCommerceIdentity(request);
    const cart = getCartIfExists(resolved.identity, locale);
    return attachGuestCartCookie(
      NextResponse.json({ cart: cart ?? emptyCart(), user: resolved.user }),
      resolved.guestTokenToSet,
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load cart." },
      { status: 400 },
    );
  }
}

function emptyCart() {
  return {
    id: "",
    items: [],
    currency: "USD" as const,
    subtotalCents: 0,
    shippingCents: 0,
    taxCents: 0,
    totalCents: 0,
    updatedAt: "",
  };
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = (await request.json()) as {
      productId?: string;
      quantity?: number;
      locale?: string;
    };
    if (!body.productId || !Number.isFinite(body.quantity)) {
      return NextResponse.json(
        { error: "productId and quantity are required." },
        { status: 400 },
      );
    }
    const resolved = await resolveCommerceIdentity(request);
    const locale = normalizeStoreLocale(body.locale);
    const cart = setCartItem(
      resolved.identity,
      body.productId,
      Number(body.quantity),
      locale,
    );
    return attachGuestCartCookie(
      NextResponse.json({ cart }),
      resolved.guestTokenToSet,
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update cart." },
      { status: error instanceof RequestValidationError ? error.status : 400 },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const url = new URL(request.url);
    const productId = url.searchParams.get("productId");
    if (!productId) {
      return NextResponse.json({ error: "productId is required." }, { status: 400 });
    }
    const resolved = await resolveCommerceIdentity(request);
    const locale = normalizeStoreLocale(url.searchParams.get("locale"));
    const cart = removeCartItem(resolved.identity, productId, locale);
    return attachGuestCartCookie(
      NextResponse.json({ cart }),
      resolved.guestTokenToSet,
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to remove cart item." },
      { status: error instanceof RequestValidationError ? error.status : 400 },
    );
  }
}
