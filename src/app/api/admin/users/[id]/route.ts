import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import { recordAuditEvent } from "@/lib/db/admin";
import { getUserById, listUsers, updateUserRole } from "@/lib/db/users";

export const runtime = "nodejs";

const bodySchema = z.object({ role: z.enum(["CUSTOMER", "ADMIN"]) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireRole(request, "ADMIN");
    const { id } = await context.params;
    const { role } = bodySchema.parse(await request.json());
    const current = getUserById(id);
    if (!current) return NextResponse.json({ error: { message: "Account not found." } }, { status: 404 });
    if (id === actor.id && role !== "ADMIN") {
      return NextResponse.json({ error: { message: "You cannot remove your own administrator access." } }, { status: 409 });
    }
    if (current.role === "ADMIN" && role === "CUSTOMER") {
      const administratorCount = listUsers({ limit: 200 }).filter((user) => user.role === "ADMIN").length;
      if (administratorCount <= 1) {
        return NextResponse.json({ error: { message: "At least one administrator account is required." } }, { status: 409 });
      }
    }
    const user = updateUserRole(id, role);
    if (!user) return NextResponse.json({ error: { message: "Account not found." } }, { status: 404 });
    recordAuditEvent({ actorUserId: actor.id, action: "user.role.updated", entityType: "user", entityId: id, metadata: { role } });
    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: { message: "Invalid account role." } }, { status: 400 });
    }
    return jsonError(error);
  }
}
