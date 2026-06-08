import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import {
  adminProductCategories,
  adminProductCategorySlug,
} from "@/lib/catalog/admin-product";
import {
  archiveProduct,
  getProductById,
  publishProduct,
  reviewProduct,
  restoreProductToDraft,
  submitProductForReview,
  updateProductDraft,
} from "@/lib/db/products";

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

const updateSchema = z.object({
  draft: z.object({
    sku: z.string().trim().min(3).max(40),
    category: z.enum(adminProductCategories),
    material: z.string().trim().min(2).max(240),
    finish: z.string().trim().min(2).max(120),
    dimensions: z.string().trim().min(3).max(180),
    price: z.number().int().min(0).max(1_000_000),
    stock: z.number().int().min(0).max(100_000),
    leadTimeWeeks: z.number().int().min(0).max(104),
    translations: z.object({ en: localizedCopySchema, ko: localizedCopySchema, zh: localizedCopySchema }),
    images: z.array(z.string().trim().min(1).max(500)).max(12),
  }),
  generationJobIds: z.array(z.string().uuid()).max(20).optional(),
});

const completedReviewChecksSchema = z.object({
  accuracy: z.literal(true),
  localization: z.literal(true),
  images: z.literal(true),
  pricing: z.literal(true),
}).strict();

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("submit-review") }),
  z.object({
    action: z.literal("approve"),
    checks: completedReviewChecksSchema,
    notes: z.string().trim().max(2_000).optional(),
  }),
  z.object({ action: z.literal("reject"), notes: z.string().trim().min(3).max(2_000) }),
  z.object({ action: z.literal("publish") }),
  z.object({ action: z.literal("archive") }),
  z.object({ action: z.literal("restore-draft") }),
]);

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(request, "ADMIN");
    const { id } = await context.params;
    const product = getProductById(id, "en");
    if (!product) return NextResponse.json({ error: { message: "Product not found." } }, { status: 404 });
    const korean = getProductById(id, "ko");
    const chinese = getProductById(id, "zh");
    return NextResponse.json({
      product,
      translations: {
        en: pickTranslation(product),
        ko: pickTranslation(korean ?? product),
        zh: pickTranslation(chinese ?? product),
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(request, "ADMIN");
    const { id } = await context.params;
    const { draft, generationJobIds } = updateSchema.parse(await request.json());
    const product = updateProductDraft(
      id,
      {
        sku: draft.sku,
        categorySlug: adminProductCategorySlug(draft.category),
        priceCents: draft.price * 100,
        stock: draft.stock,
        dimensions: { display: draft.dimensions, finish: draft.finish, leadTime: `${draft.leadTimeWeeks} weeks` },
        materials: draft.material.split(",").map((value) => value.trim()).filter(Boolean),
        aiGenerationJobIds: generationJobIds ?? [],
        translations: {
          en: toTranslation(draft.translations.en),
          ko: toTranslation(draft.translations.ko),
          zh: toTranslation(draft.translations.zh),
        },
        images: draft.images.map((url, index) => ({
          url,
          alt: {
            en: `${draft.translations.en.name}, view ${index + 1}`,
            ko: `${draft.translations.ko.name}, 이미지 ${index + 1}`,
            zh: `${draft.translations.zh.name}，图片 ${index + 1}`,
          },
        })),
      },
      user.id,
    );
    if (!product) {
      return NextResponse.json({ error: { message: "Only draft or in-review products can be edited." } }, { status: 409 });
    }
    revalidatePath("/", "layout");
    return NextResponse.json({ product });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: { message: "The product draft is incomplete.", issues: z.treeifyError(error) } }, { status: 400 });
    }
    return jsonError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(request, "ADMIN");
    const { id } = await context.params;
    const action = actionSchema.parse(await request.json());
    const product = action.action === "submit-review"
      ? submitProductForReview(id, user.id)
      : action.action === "approve"
        ? reviewProduct(id, {
            decision: "APPROVED",
            notes: action.notes,
            reviewerId: user.id,
            checks: action.checks,
          })
        : action.action === "reject"
          ? reviewProduct(id, { decision: "REJECTED", notes: action.notes, reviewerId: user.id })
          : action.action === "publish"
            ? publishProduct(id, user.id)
            : action.action === "archive"
              ? archiveProduct(id, user.id)
              : restoreProductToDraft(id, user.id);
    if (!product) {
      return NextResponse.json(
        {
          error: {
            message:
              action.action === "publish"
                ? "Approval is required before publishing."
                : "The requested product transition is not valid from its current state.",
          },
        },
        { status: 409 },
      );
    }
    if (["publish", "archive", "restore-draft"].includes(action.action)) {
      revalidatePath("/", "layout");
    }
    return NextResponse.json({ product });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: { message: "Invalid product workflow action." } }, { status: 400 });
    }
    return jsonError(error);
  }
}

function toTranslation(copy: z.infer<typeof localizedCopySchema>) {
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

function pickTranslation(product: NonNullable<ReturnType<typeof getProductById>>) {
  const [legacyDescription, ...legacyStory] = product.description.split(/\n\s*\n/);
  return {
    name: product.name,
    shortDescription: product.shortDescription ?? "",
    description: product.story ? product.description : (legacyDescription ?? ""),
    story: product.story ?? (legacyStory.join("\n\n") || product.description),
    material: product.materials.join(", "),
    finish: product.finish ?? String(product.dimensions?.finish ?? "Natural finish"),
    dimensions: product.localizedDimensions ?? String(product.dimensions?.display ?? "To be confirmed"),
    leadTime: product.leadTime ?? String(product.dimensions?.leadTime ?? "To be confirmed"),
    care: product.care ?? "Dust with a dry, soft cloth and avoid prolonged direct sunlight.",
  };
}
