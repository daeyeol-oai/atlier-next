import { getAssistantConversationId } from "@/lib/assistant/access";
import {
  artifactDownloadName,
  canDownloadArtifact,
  getArtifactDocument,
  readArtifactBytes,
} from "@/lib/assistant/artifacts/store";
import { getSession } from "@/lib/auth/session";

export const runtime = "nodejs";

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const document = getArtifactDocument(id);
  if (!document) return notFound();

  const user = await getSession(request);
  const cookieConversationId = getAssistantConversationId(request);
  if (!canDownloadArtifact({ document, user, cookieConversationId })) {
    return notFound();
  }

  try {
    const bytes = await readArtifactBytes(document);
    const fileName = artifactDownloadName(document);
    const asciiName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const payload = new Uint8Array(bytes.byteLength);
    payload.set(bytes);
    return new Response(payload.buffer, {
      headers: {
        "content-type": document.mimeType,
        "content-length": String(bytes.byteLength),
        "content-disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}
