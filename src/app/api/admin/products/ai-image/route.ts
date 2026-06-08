import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { OPENAI_MODELS } from "@/lib/ai/models";
import { getOpenAIClient, isOpenAIDemoMode } from "@/lib/ai/openai";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import { recordAuditEvent } from "@/lib/db/admin";
import { createAiGenerationJob } from "@/lib/db/ai-generation";
import { getProductById } from "@/lib/db/products";

export const runtime = "nodejs";
export const maxDuration = 120;

const inputSchema = z.object({
  productName: z.string().trim().min(2).max(100),
  prompt: z.string().trim().min(20).max(3_500),
  view: z.enum(["hero", "detail", "lifestyle"]).default("hero"),
  productId: z.string().trim().min(1).max(120).optional(),
});

const demoImages = {
  hero: "/images/products/hida-chair.png",
  detail: "/images/products/awa-lamp.png",
  lifestyle: "/images/products/kiso-sofa.png",
} as const;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(request, "ADMIN");
    const input = inputSchema.parse(await request.json());
    if (input.productId && !getProductById(input.productId)) {
      return NextResponse.json({ error: { message: "Product not found." } }, { status: 404 });
    }

    if (isOpenAIDemoMode()) {
      const generation = createAiGenerationJob({
        entityType: "product_image",
        entityId: input.productId ?? null,
        model: "demo-static",
        prompt: input.prompt,
        output: { demo: true, url: demoImages[input.view], view: input.view },
        createdBy: user.id,
      });
      recordAuditEvent({
        actorUserId: user.id,
        action: "product.image.demo-selected",
        entityType: "product_image",
        metadata: { productName: input.productName, view: input.view },
      });
      return NextResponse.json({
        image: {
          url: demoImages[input.view],
          demo: true,
          model: null,
          provenanceId: null,
          generationJobId: generation.id,
          prompt: input.prompt,
        },
      });
    }

    const fullPrompt = buildPrompt(input);
    const response = await getOpenAIClient().images.generate({
      model: process.env.OPENAI_IMAGE_MODEL?.trim() || OPENAI_MODELS.image,
      prompt: fullPrompt,
      n: 1,
      size: input.view === "detail" ? "1024x1536" : "1536x1024",
      quality: "high",
      background: "opaque",
      output_format: "png",
      moderation: "auto",
      user: user.id,
    });
    const encoded = response.data?.[0]?.b64_json;
    if (!encoded) {
      return NextResponse.json({ error: { message: "OpenAI returned no image data." } }, { status: 502 });
    }

    const id = randomUUID();
    const filename = `${id}.png`;
    const storageDir = mediaStorageDir();
    await mkdir(storageDir, { recursive: true });
    await writeFile(path.join(storageDir, filename), Buffer.from(encoded, "base64"));
    const model = process.env.OPENAI_IMAGE_MODEL?.trim() || OPENAI_MODELS.image;
    const provenance = {
      id,
      filename,
      url: `/api/media/${filename}`,
      createdAt: new Date().toISOString(),
      createdBy: user.id,
      productId: input.productId ?? null,
      model,
      productName: input.productName,
      view: input.view,
      brief: input.prompt,
      generatedPrompt: fullPrompt,
      outputFormat: response.output_format ?? "png",
      quality: response.quality ?? "high",
      size: response.size ?? (input.view === "detail" ? "1024x1536" : "1536x1024"),
      usage: response.usage ?? null,
    };
    const generation = createAiGenerationJob({
      entityType: "product_image",
      entityId: input.productId ?? null,
      model,
      prompt: fullPrompt,
      output: provenance,
      createdBy: user.id,
    });
    await writeFile(
      path.join(storageDir, `${id}.json`),
      JSON.stringify({ ...provenance, generationJobId: generation.id }, null, 2),
      "utf8",
    );
    recordAuditEvent({
      actorUserId: user.id,
      action: "product.image.generated",
      entityType: "product_image",
      entityId: id,
      metadata: {
        productId: input.productId ?? null,
        generationJobId: generation.id,
        productName: input.productName,
        view: input.view,
        model,
      },
    });

    return NextResponse.json({
      image: {
        url: `/api/media/${filename}`,
        demo: false,
        model,
        provenanceId: id,
        generationJobId: generation.id,
        prompt: fullPrompt,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { message: "The image brief is incomplete.", issues: z.treeifyError(error) } },
        { status: 400 },
      );
    }
    console.error("AI product image generation failed", error);
    return jsonError(error);
  }
}

function mediaStorageDir() {
  return path.resolve(process.cwd(), process.env.MEDIA_STORAGE_DIR?.trim() || "data/media");
}

function buildPrompt(input: z.infer<typeof inputSchema>) {
  const framing =
    input.view === "detail"
      ? "Portrait 4:5 close material and joinery study, full key detail visible."
      : input.view === "lifestyle"
        ? "Landscape 3:2 quiet interior lifestyle view, product remains unmistakably primary."
        : "Landscape 3:2 premium catalog hero, complete product clearly visible with generous negative space.";
  return [
    `Create a photorealistic product image for ${input.productName}.`,
    input.prompt,
    framing,
    "Quiet Monograph art-book direction: calm asymmetric composition, cream lime-plaster architecture, honest natural materials, muted oak, ivory, warm gray, and restrained moss tones.",
    "Soft northern daylight, precise material texture, subtle analog film grain, high-end furniture editorial photography, natural 50 mm perspective.",
    "No people, text, typography, logos, watermarks, price labels, visual glitches, duplicated furniture, or unsupported accessories. Do not alter the described product construction.",
  ].join("\n");
}
