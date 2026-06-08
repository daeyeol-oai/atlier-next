import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireUser } from "@/lib/auth/session";
import { listWishlist, mergeWishlistItems } from "@/lib/db/commerce";
import { normalizeStoreLocale } from "@/lib/store/locale";

export const runtime = "nodejs";

const mergeSchema = z
  .object({
    productIds: z
      .array(z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9_-]+$/))
      .max(100),
    locale: z.enum(["en", "ko", "zh"]).optional(),
  })
  .strict();

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser(request);
    const body = mergeSchema.parse(await request.json());
    const locale = normalizeStoreLocale(body.locale);
    const merged = mergeWishlistItems(user.id, body.productIds);
    return NextResponse.json({
      merged,
      persistence: "sqlite",
      products: listWishlist(user.id, locale),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid wishlist merge request." }, { status: 400 });
    }
    return jsonError(error);
  }
}
