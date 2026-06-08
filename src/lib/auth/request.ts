import "server-only";

import { createHash } from "node:crypto";
import { isIP } from "node:net";

const MAX_AUTH_RATE_LIMIT_KEYS = 5_000;

function trustsForwardedHeaders() {
  return process.env.ATLIER_TRUST_PROXY?.trim().toLowerCase() === "true";
}

function clientAddress(request: Request) {
  if (!trustsForwardedHeaders()) return null;
  const candidate =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim();
  return candidate && isIP(candidate) ? candidate : null;
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return;

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new RequestValidationError("Cross-origin request rejected.", 403);
  }

  const requestUrl = new URL(request.url);
  const forwardedProtocol = trustsForwardedHeaders()
    ? request.headers
        .get("x-forwarded-proto")
        ?.split(",")[0]
        ?.trim()
        .toLowerCase()
    : undefined;
  const protocol =
    forwardedProtocol === "http" || forwardedProtocol === "https"
      ? `${forwardedProtocol}:`
      : requestUrl.protocol;
  const forwardedHost = trustsForwardedHeaders()
    ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    : undefined;
  const candidateHosts = new Set(
    [forwardedHost, request.headers.get("host"), requestUrl.host].filter(
      (host): host is string => Boolean(host),
    ),
  );
  const acceptedOrigins = new Set(
    Array.from(candidateHosts, (host) => `${protocol}//${host}`),
  );

  if (!acceptedOrigins.has(originUrl.origin)) {
    throw new RequestValidationError("Cross-origin request rejected.", 403);
  }
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new RequestValidationError("Content-Type must be application/json.", 415);
  }
  try {
    const value = (await request.json()) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch {
    throw new RequestValidationError("Invalid JSON body.", 400);
  }
}

export class RequestValidationError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

type RateLimitEntry = { count: number; resetAt: number };
const rateLimitGlobal = globalThis as typeof globalThis & {
  __atlierAuthRateLimits?: Map<string, RateLimitEntry>;
};
const authRateLimits = rateLimitGlobal.__atlierAuthRateLimits ?? new Map<string, RateLimitEntry>();
rateLimitGlobal.__atlierAuthRateLimits = authRateLimits;

export function enforceAuthRateLimit(
  request: Request,
  action: "login" | "signup",
  options: { limit?: number; windowMs?: number; principal?: string | null } = {},
): void {
  const limit = options.limit ?? (action === "login" ? 10 : 5);
  const windowMs = options.windowMs ?? 15 * 60 * 1_000;
  const now = Date.now();
  const principal = options.principal?.trim().toLowerCase();
  const address = clientAddress(request);
  const keys = [
    ...(principal
      ? [
          `${action}:principal:${createHash("sha256")
            .update(principal)
            .digest("hex")}`,
        ]
      : []),
    ...(address ? [`${action}:address:${address}`] : []),
  ];
  pruneAuthRateLimits(now);
  const newKeyCount = keys.reduce(
    (count, key) => count + (authRateLimits.has(key) ? 0 : 1),
    0,
  );
  if (authRateLimits.size + newKeyCount > MAX_AUTH_RATE_LIMIT_KEYS) {
    throw new RequestValidationError("Too many attempts. Try again in a few minutes.", 429);
  }
  for (const key of keys) {
    const current = authRateLimits.get(key);
    if (current && current.resetAt > now && current.count >= limit) {
      throw new RequestValidationError("Too many attempts. Try again in a few minutes.", 429);
    }
  }
  for (const key of keys) {
    const current = authRateLimits.get(key);
    if (!current || current.resetAt <= now) {
      authRateLimits.set(key, { count: 1, resetAt: now + windowMs });
    } else {
      current.count += 1;
    }
  }
}

function pruneAuthRateLimits(now: number) {
  for (const [key, entry] of authRateLimits) {
    if (entry.resetAt <= now) authRateLimits.delete(key);
  }
}

export function requestMetadata(request: Request) {
  return {
    userAgent: request.headers.get("user-agent"),
    ipAddress: trustsForwardedHeaders() ? clientAddress(request) : null,
  };
}
