import { NextResponse } from "next/server";
import { verifyPassword } from "@/lib/auth/password";
import { assertSameOrigin, enforceAuthRateLimit, readJsonObject, requestMetadata, RequestValidationError } from "@/lib/auth/request";
import { attachSessionCookie, jsonError } from "@/lib/auth/response";
import { createSession } from "@/lib/auth/session";
import { validateEmail, validatePassword } from "@/lib/auth/validation";
import { getUserByEmail } from "@/lib/db/users";

export const runtime = "nodejs";

const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$XkPrv2LoKYTNFKb1JOJ1Ew$amdKgkA6am2zQkQl6xa7F-f3lS8OxzzVVd_P6LTVTKbkYaBgHzsEaC_e6F91HnPh_1RnzTy9d9Tb7HdLlXWCiA";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    const email = validateEmail(body.email);
    enforceAuthRateLimit(request, "login", { principal: email });
    const password = validatePassword(body.password);
    const user = getUserByEmail(email);
    const validPassword = verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!user || !validPassword) {
      throw new RequestValidationError("Email or password is incorrect.", 401);
    }
    const session = createSession(user.id, requestMetadata(request));
    return attachSessionCookie(NextResponse.json({ user: session.user }), session.token, session.expiresAt);
  } catch (error) {
    return jsonError(error);
  }
}
