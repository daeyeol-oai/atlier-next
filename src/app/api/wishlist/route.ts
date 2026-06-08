import { NextResponse } from "next/server";
import { assertSameOrigin, RequestValidationError } from "@/lib/auth/request";
import { listWishlist, toggleWishlist } from "@/lib/db/commerce";
import { getSession } from "@/lib/auth/session";
import { normalizeStoreLocale } from "@/lib/store/locale";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getSession(request);
  if (!user) {
    return NextResponse.json({ products: [], persistence: "client" });
  }
  const locale = normalizeStoreLocale(new URL(request.url).searchParams.get("locale"));
  return NextResponse.json({ products: listWishlist(user.id, locale), persistence: "sqlite" });
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await getSession(request);
    if (!user) {
      return NextResponse.json({ ok: true, persistence: "client" });
    }
    const body = (await request.json()) as { productId?: string };
    if (!body.productId) {
      return NextResponse.json({ error: "productId is required." }, { status: 400 });
    }
    const active = toggleWishlist(user.id, body.productId);
    return NextResponse.json({ ok: true, productId: body.productId, active, persistence: "sqlite" });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update wishlist." },
      { status: error instanceof RequestValidationError ? error.status : 400 },
    );
  }
}
