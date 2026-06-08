import { NextResponse } from "next/server";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorefrontProductBySlug } from "@/lib/store/repository";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const locale = normalizeStoreLocale(new URL(request.url).searchParams.get("locale"));
  const product = getStorefrontProductBySlug((await params).slug, locale);

  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  return NextResponse.json({ product, locale });
}
