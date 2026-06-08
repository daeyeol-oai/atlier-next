import "server-only";

import { RequestValidationError } from "@/lib/auth/request";

type RateLimitEntry = { count: number; resetAt: number };

const rateLimitState = globalThis as typeof globalThis & {
  __atlierAssistantRateLimits?: Map<string, RateLimitEntry>;
};

const assistantRateLimits =
  rateLimitState.__atlierAssistantRateLimits ??
  new Map<string, RateLimitEntry>();
rateLimitState.__atlierAssistantRateLimits = assistantRateLimits;

export function enforceAssistantRateLimit(
  request: Request,
  action:
    | "session"
    | "delegate"
    | "tool"
    | "artifact"
    | "history"
    | "improvement",
  principal?: string | null,
  options: { limit: number; windowMs?: number } = { limit: 10 },
) {
  const now = Date.now();
  const windowMs = options.windowMs ?? 10 * 60 * 1_000;
  const address =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "local";
  const key = `${action}:${principal ?? address}`;
  const current = assistantRateLimits.get(key);

  if (!current || current.resetAt <= now) {
    assistantRateLimits.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    if (current.count >= options.limit) {
      throw new RequestValidationError(
        "Too many assistant requests. Please try again in a few minutes.",
        429,
      );
    }
    current.count += 1;
  }

  if (assistantRateLimits.size > 5_000) {
    for (const [entryKey, entry] of assistantRateLimits) {
      if (entry.resetAt <= now) assistantRateLimits.delete(entryKey);
    }
  }
}
