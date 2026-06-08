import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import { updateOrderStatus } from "@/lib/db/admin";

export const runtime = "nodejs";

const bodySchema = z.object({ status: z.enum(["PLACED", "PROCESSING", "FULFILLED", "CANCELLED"]) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(request, "ADMIN");
    const { id } = await context.params;
    const { status } = bodySchema.parse(await request.json());
    if (!updateOrderStatus(id, status, user.id)) {
      return NextResponse.json({ error: { message: "Order not found." } }, { status: 404 });
    }
    return NextResponse.json({ order: { id, status } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: { message: "Invalid order status." } }, { status: 400 });
    }
    return jsonError(error);
  }
}
