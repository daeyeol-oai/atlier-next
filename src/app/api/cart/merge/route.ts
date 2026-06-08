import { NextResponse } from "next/server";
import { assertSameOrigin, RequestValidationError } from "@/lib/auth/request";
import { getSession } from "@/lib/auth/session";
import { mergeGuestCartIntoUser } from "@/lib/db/commerce";
import { getGuestCartToken } from "@/lib/store/server-identity";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await getSession(request);
    if (!user) {
      return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
    }
    const guestToken = getGuestCartToken(request);
    if (guestToken) mergeGuestCartIntoUser(user.id, guestToken);
    return NextResponse.json({ ok: true, merged: Boolean(guestToken) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to merge cart." },
      { status: error instanceof RequestValidationError ? error.status : 400 },
    );
  }
}
