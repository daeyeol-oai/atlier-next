import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

const pngFilename = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/i;

export async function GET(_request: Request, context: { params: Promise<{ filename: string }> }) {
  const { filename } = await context.params;
  if (!pngFilename.test(filename)) return new Response("Not found", { status: 404 });

  const storageDir = path.resolve(process.cwd(), process.env.MEDIA_STORAGE_DIR?.trim() || "data/media");
  try {
    const bytes = await readFile(path.join(storageDir, filename));
    return new Response(bytes, {
      headers: {
        "content-type": "image/png",
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
