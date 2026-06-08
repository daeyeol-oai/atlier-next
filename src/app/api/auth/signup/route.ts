import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth/password";
import { assertSameOrigin, enforceAuthRateLimit, readJsonObject, requestMetadata, RequestValidationError } from "@/lib/auth/request";
import { attachSessionCookie, jsonError } from "@/lib/auth/response";
import { createSession } from "@/lib/auth/session";
import { validateEmail, validateLocale, validateName, validatePassword } from "@/lib/auth/validation";
import { getDb, withTransaction } from "@/lib/db/client";
import { createUser, getUserByEmail } from "@/lib/db/users";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    const email = validateEmail(body.email);
    enforceAuthRateLimit(request, "signup", { principal: email });
    const password = validatePassword(body.password);
    const name = validateName(body.name);
    const passwordHash = hashPassword(password);
    const db = getDb();
    const session = withTransaction((transaction) => {
      if (getUserByEmail(email, transaction)) {
        throw new RequestValidationError("An account already uses this email.", 409);
      }
      const user = createUser(
        { email, name, passwordHash, locale: validateLocale(body.locale) },
        transaction,
      );
      return createSession(user.id, requestMetadata(request), transaction);
    }, db);
    return attachSessionCookie(NextResponse.json({ user: session.user }, { status: 201 }), session.token, session.expiresAt);
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed: users\.email/i.test(error.message)) {
      return jsonError(new RequestValidationError("An account already uses this email.", 409));
    }
    return jsonError(error);
  }
}
