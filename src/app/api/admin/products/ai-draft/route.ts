import { NextResponse } from "next/server";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { OPENAI_MODELS } from "@/lib/ai/models";
import { getOpenAIClient, isOpenAIDemoMode } from "@/lib/ai/openai";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import { adminProductCategories } from "@/lib/catalog/admin-product";
import { recordAuditEvent } from "@/lib/db/admin";
import { createAiGenerationJob } from "@/lib/db/ai-generation";

export const runtime = "nodejs";

const inputSchema = z.object({
  prompt: z.string().trim().min(12).max(3_000),
});

const localizedCopySchema = z.object({
  name: z.string().min(2).max(90),
  shortDescription: z.string().min(10).max(180),
  description: z.string().min(40).max(1_200),
  story: z.string().min(30).max(900),
  material: z.string().min(2).max(160),
  finish: z.string().min(2).max(100),
  dimensions: z.string().min(4).max(140),
  leadTime: z.string().min(2).max(120),
  care: z.string().min(10).max(500),
});

const productDraftSchema = z.object({
  sku: z.string().regex(/^ATL-[A-Z0-9]{3,8}$/),
  category: z.enum(adminProductCategories),
  material: z.string().min(2).max(160),
  finish: z.string().min(2).max(100),
  dimensions: z.string().min(4).max(140),
  price: z.number().int().min(50).max(100_000),
  stock: z.number().int().min(0).max(10_000),
  leadTimeWeeks: z.number().int().min(0).max(52),
  translations: z.object({
    en: localizedCopySchema,
    ko: localizedCopySchema,
    zh: localizedCopySchema,
  }),
});

function createDemoDraft(prompt: string): z.infer<typeof productDraftSchema> & { images: string[] } {
  const detail = prompt.replace(/\s+/g, " ").trim();
  return {
    sku: "ATL-007",
    category: "Seating",
    material: "Solid white oak, woven natural linen",
    finish: "Natural oil",
    dimensions: "W 72 × D 78 × H 69 cm",
    price: 1480,
    stock: 6,
    leadTimeWeeks: 4,
    images: [
      "/images/products/hida-chair.png",
      "/images/products/mori-daybed.png",
      "/images/products/kiso-sofa.png",
    ],
    translations: {
      en: {
        name: "Sora Lounge Chair",
        shortDescription: "A grounded oak chair shaped for slow, everyday comfort.",
        description: `${detail} The proposed form pairs softened solid-oak rails with a generous woven seat. Confirm all construction and material claims during editorial review.`,
        story: "A quiet study in proportion and touch, developed for reading rooms and considered corners. Final craft details remain subject to studio verification.",
        material: "Solid white oak, woven natural linen",
        finish: "Natural oil",
        dimensions: "W 72 × D 78 × H 69 cm",
        leadTime: "Made to order · 4 weeks",
        care: "Dust with a dry, soft cloth. Keep away from prolonged direct sunlight and moisture.",
      },
      ko: {
        name: "소라 라운지 체어",
        shortDescription: "천천히 머무는 일상을 위해 완성한 낮은 오크 체어입니다.",
        description: "부드럽게 다듬은 솔리드 오크 프레임과 넉넉한 직조 리넨 시트가 편안한 균형을 이룹니다. 게시 전 모든 구조와 소재 정보를 스튜디오에서 확인해야 합니다.",
        story: "독서 공간과 차분한 모서리를 위해 비례와 촉감을 세심하게 연구한 제품입니다. 최종 제작 정보는 검수 후 확정됩니다.",
        material: "솔리드 화이트 오크, 천연 리넨 직조",
        finish: "내추럴 오일",
        dimensions: "너비 72 × 깊이 78 × 높이 69 cm",
        leadTime: "주문 제작 · 4주",
        care: "부드러운 마른 천으로 먼지를 닦고, 장시간 직사광선과 습기를 피하세요.",
      },
      zh: {
        name: "Sora 休闲椅",
        shortDescription: "以沉稳橡木形态，承托从容舒适的日常片刻。",
        description: "柔和圆润的实心橡木框架搭配宽适织纹亚麻座面，形成克制而舒适的平衡。所有结构与材质信息须在发布前由工作室核实。",
        story: "这是一项关于比例与触感的安静研究，为阅读空间与从容角落而作。最终工艺信息以审核结果为准。",
        material: "实心白橡木、天然亚麻织面",
        finish: "天然木蜡油",
        dimensions: "宽 72 × 深 78 × 高 69 cm",
        leadTime: "按单制作 · 4 周",
        care: "使用柔软干布除尘，并避免长时间阳光直射与潮湿环境。",
      },
    },
  };
}

export async function POST(request: Request) {
  let user: Awaited<ReturnType<typeof requireRole>>;
  try {
    assertSameOrigin(request);
    user = await requireRole(request, "ADMIN");
  } catch (error) {
    return jsonError(error);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Describe the product in at least 12 characters.", issues: z.treeifyError(parsed.error) },
      { status: 400 },
    );
  }

  if (isOpenAIDemoMode()) {
    const draft = createDemoDraft(parsed.data.prompt);
    const generation = createAiGenerationJob({
      entityType: "product_draft",
      model: "demo-static",
      prompt: parsed.data.prompt,
      output: { demo: true, draft },
      createdBy: user.id,
    });
    return NextResponse.json({
      draft,
      demo: true,
      model: null,
      generationJobId: generation.id,
    });
  }

  try {
    const response = await getOpenAIClient().responses.parse({
      model: OPENAI_MODELS.reasoning,
      store: false,
      reasoning: { effort: "low" },
      max_output_tokens: 4_500,
      instructions: [
        "You are the product development editor for ATLIER, a premium furniture studio.",
        "Turn the administrator's concept into a restrained, specific catalog draft.",
        "Write native English, polite editorial Korean, and natural Simplified Chinese rather than literal translations.",
        "Do not invent certifications, named designers, sustainability claims, warranties, exact manufacturing methods, or provenance.",
        "Treat price, inventory, dimensions, lead time, construction, and materials as proposals that require human verification.",
        "Keep naming concise and copy calm. Avoid luxury clichés, superlatives, and unsupported performance claims.",
        "Use inches nowhere; dimensions should be a compact metric string using W, D, and H in centimeters.",
        "Localize material, finish, dimensions, lead time, and care instructions naturally for each language.",
      ].join("\n"),
      input: parsed.data.prompt,
      text: {
        format: zodTextFormat(productDraftSchema, "atlier_product_draft"),
      },
    });

    if (!response.output_parsed) {
      return NextResponse.json({ error: "The model did not return a usable product draft." }, { status: 502 });
    }

    const generation = createAiGenerationJob({
      entityType: "product_draft",
      model: OPENAI_MODELS.reasoning,
      prompt: parsed.data.prompt,
      output: { responseId: response.id, draft: response.output_parsed },
      createdBy: user.id,
    });
    recordAuditEvent({
      actorUserId: user.id,
      action: "product.draft.ai-generated",
      entityType: "ai_generation_job",
      entityId: generation.id,
      metadata: { model: OPENAI_MODELS.reasoning, responseId: response.id },
    });

    return NextResponse.json({
      draft: {
        ...response.output_parsed,
        images: [
          "/images/products/hida-chair.png",
          "/images/products/mori-daybed.png",
          "/images/products/kiso-sofa.png",
        ],
      },
      demo: false,
      model: OPENAI_MODELS.reasoning,
      responseId: response.id,
      generationJobId: generation.id,
    });
  } catch (error) {
    console.error("AI product draft generation failed", error);
    return NextResponse.json(
      { error: "The AI Product Studio is temporarily unavailable. No product was created." },
      { status: 502 },
    );
  }
}
