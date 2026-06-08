import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import { createProductDraft, listProducts } from "@/lib/db/products";

export const runtime = "nodejs";

const localizedCopySchema = z.object({
  name: z.string().trim().min(2).max(90),
  shortDescription: z.string().trim().min(2).max(180),
  description: z.string().trim().min(10).max(1_500),
  story: z.string().trim().min(10).max(1_000),
  material: z.string().trim().min(2).max(240),
  finish: z.string().trim().min(2).max(120),
  dimensions: z.string().trim().min(3).max(180),
  leadTime: z.string().trim().min(2).max(120),
  care: z.string().trim().min(5).max(500),
});

const draftSchema = z.object({
  sku: z.string().trim().min(3).max(40),
  category: z.string().trim().min(2).max(80),
  material: z.string().trim().min(2).max(240),
  finish: z.string().trim().min(2).max(120),
  dimensions: z.string().trim().min(3).max(180),
  price: z.number().int().min(0).max(1_000_000),
  stock: z.number().int().min(0).max(100_000),
  leadTimeWeeks: z.number().int().min(0).max(104),
  translations: z.object({ en: localizedCopySchema, ko: localizedCopySchema, zh: localizedCopySchema }),
  images: z.array(z.string().trim().min(1).max(500)).max(12),
});

const createSchema = z.object({
  draft: draftSchema,
  prompt: z.string().trim().max(3_000).optional(),
  generationJobIds: z.array(z.string().uuid()).max(20).optional(),
});

export type AdminProductDraftInput = z.infer<typeof draftSchema>;

export async function GET(request: Request) {
  try {
    await requireRole(request, "ADMIN");
    const url = new URL(request.url);
    const query = url.searchParams.get("query") ?? undefined;
    return NextResponse.json({ products: listProducts({ query, limit: 200 }) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(request, "ADMIN");
    const body = createSchema.parse(await request.json());
    const product = createProductDraft({
      slug: uniqueSlug(body.draft.translations.en.name),
      sku: body.draft.sku,
      categorySlug: categorySlug(body.draft.category),
      priceCents: body.draft.price * 100,
      currency: "USD",
      stock: body.draft.stock,
      dimensions: {
        display: body.draft.dimensions,
        finish: body.draft.finish,
        leadTime: `${body.draft.leadTimeWeeks} weeks`,
      },
      materials: body.draft.material.split(",").map((value) => value.trim()).filter(Boolean),
      aiGenerated: true,
      aiPrompt: body.prompt ?? null,
      aiGenerationJobIds: body.generationJobIds ?? [],
      createdBy: user.id,
      translations: {
        en: translationInput(body.draft.translations.en),
        ko: translationInput(body.draft.translations.ko),
        zh: translationInput(body.draft.translations.zh),
      },
      images: body.draft.images.map((url, index) => ({
        url,
        alt: {
          en: `${body.draft.translations.en.name}, view ${index + 1}`,
          ko: `${body.draft.translations.ko.name}, 이미지 ${index + 1}`,
          zh: `${body.draft.translations.zh.name}，图片 ${index + 1}`,
        },
      })),
    });
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: { message: "The product draft is incomplete.", issues: z.treeifyError(error) } }, { status: 400 });
    }
    if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) {
      return NextResponse.json({ error: { message: "That SKU already exists. Choose a unique SKU." } }, { status: 409 });
    }
    return jsonError(error);
  }
}

function translationInput(copy: z.infer<typeof localizedCopySchema>) {
  return {
    name: copy.name,
    shortDescription: copy.shortDescription,
    description: copy.description,
    story: copy.story,
    material: copy.material.split(",").map((value) => value.trim()).filter(Boolean),
    finish: copy.finish,
    dimensions: copy.dimensions,
    leadTime: copy.leadTime,
    care: copy.care,
  };
}

function categorySlug(category: string) {
  const normalized = category.trim().toLowerCase();
  return normalized === "accessories" ? "objects" : normalized;
}

function uniqueSlug(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "atlier-piece";
  return `${base}-${Date.now().toString(36).slice(-6)}`;
}
