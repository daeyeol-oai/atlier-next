import "server-only";

import type { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { createGuestCartToken } from "@/lib/db/commerce";
import type { CartIdentity, SessionUser } from "@/lib/db/types";

export const GUEST_CART_COOKIE = "atlier_guest";
export const ORDER_RECEIPT_COOKIE = "atlier_receipt";
const GUEST_CART_TTL_SECONDS = 60 * 60 * 24 * 180;

export async function resolveCommerceIdentity(request: Request): Promise<{
  identity: CartIdentity;
  user: SessionUser | null;
  guestTokenToSet: string | null;
}> {
  const user = await getSession(request);
  if (user) {
    return { identity: { userId: user.id }, user, guestTokenToSet: null };
  }

  const existing = getCookieValue(request.headers.get("cookie"), GUEST_CART_COOKIE);
  const guestToken = existing || createGuestCartToken();
  return {
    identity: { guestToken },
    user: null,
    guestTokenToSet: existing ? null : guestToken,
  };
}

export function attachGuestCartCookie<T extends NextResponse>(
  response: T,
  token: string | null,
): T {
  if (token) {
    response.cookies.set(GUEST_CART_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: GUEST_CART_TTL_SECONDS,
      path: "/",
    });
  }
  return response;
}

export function getGuestCartToken(request: Request): string | null {
  return getCookieValue(request.headers.get("cookie"), GUEST_CART_COOKIE);
}

function getCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const entry of cookieHeader.split(";")) {
    const [key, ...parts] = entry.trim().split("=");
    if (key === name) return decodeURIComponent(parts.join("="));
  }
  return null;
}
