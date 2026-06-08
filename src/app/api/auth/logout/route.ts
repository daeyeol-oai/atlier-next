import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth/request";
import { clearSessionCookie, jsonError } from "@/lib/auth/response";
import { getSessionTokenFromRequest, revokeSessionToken } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const token = getSessionTokenFromRequest(request);
    if (token) revokeSessionToken(token);
    return clearSessionCookie(NextResponse.json({ ok: true }));
  } catch (error) {
    return jsonError(error);
  }
}
