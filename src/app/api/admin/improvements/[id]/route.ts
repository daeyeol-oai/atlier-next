import { NextResponse } from "next/server";

import { RequestValidationError } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import {
  getImprovementSubmission,
  refreshImprovementRequest,
} from "@/lib/github/improvements";
import { serializeImprovementRequest } from "@/lib/github/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireRole(request, "ADMIN");
    const { id } = await context.params;
    const existing = getImprovementSubmission(id);
    if (!existing) throw new RequestValidationError("Improvement request not found.", 404);

    try {
      const refreshed = (await refreshImprovementRequest(id)) || existing;
      return NextResponse.json({
        request: serializeImprovementRequest(refreshed),
        refresh: "complete",
      });
    } catch {
      return NextResponse.json({
        request: serializeImprovementRequest(existing),
        refresh: "unavailable",
      });
    }
  } catch (error) {
    return jsonError(error);
  }
}
