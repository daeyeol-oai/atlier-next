import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { assertSameOrigin, readJsonObject, RequestValidationError } from "@/lib/auth/request";
import { jsonError } from "@/lib/auth/response";
import { requireRole } from "@/lib/auth/session";
import { hasGitHubCredentials } from "@/lib/github/config";
import {
  createImprovementSubmission,
  ImprovementIdempotencyConflictError,
  listImprovementSubmissions,
  refreshImprovementRequest,
} from "@/lib/github/improvements";
import { serializeImprovementRequest } from "@/lib/github/response";
import {
  parseIdempotencyKey,
  parseImprovementInput,
} from "@/lib/validation/improvement";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1_000;
const RATE_LIMIT_MAX_REQUESTS = 8;

type RateLimitEntry = { count: number; resetAt: number };
const rateLimitState = globalThis as typeof globalThis & {
  __atlierImprovementRateLimits?: Map<string, RateLimitEntry>;
};
const improvementRateLimits =
  rateLimitState.__atlierImprovementRateLimits || new Map<string, RateLimitEntry>();
rateLimitState.__atlierImprovementRateLimits = improvementRateLimits;

class ImprovementDeliveryError extends Error {
  readonly status = 502;

  constructor(
    message: string,
    readonly idempotencyKey: string,
  ) {
    super(message);
  }
}

function enforceRateLimit(userId: string): void {
  const now = Date.now();
  const current = improvementRateLimits.get(userId);
  if (!current || current.resetAt <= now) {
    improvementRateLimits.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return;
  }
  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    throw new RequestValidationError("Too many improvement requests. Try again in a few minutes.", 429);
  }
  current.count += 1;
}

export async function GET(request: Request) {
  try {
    await requireRole(request, "ADMIN");
    const url = new URL(request.url);
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "50", 10);
    const limit = Number.isSafeInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 50;
    const shouldRefresh =
      url.searchParams.get("refresh") === "true" && hasGitHubCredentials();
    const submissions = listImprovementSubmissions(limit);
    const refreshed = shouldRefresh
      ? await Promise.all(
          submissions.map(async (item) => {
            if (!["ISSUE_CREATED", "TRIAGING"].includes(item.status)) return item;
            try {
              return (await refreshImprovementRequest(item.id)) ?? item;
            } catch {
              return item;
            }
          }),
        )
      : submissions;
    return NextResponse.json({
      requests: refreshed.map((item) => serializeImprovementRequest(item)),
      configuration: { githubConfigured: hasGitHubCredentials() },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(request, "ADMIN");
    enforceRateLimit(user.id);
    const body = await readJsonObject(request);
    const { prompt } = parseImprovementInput(body);
    const idempotencyKey = parseIdempotencyKey(request.headers.get("idempotency-key")) || randomUUID();

    let submission;
    try {
      submission = await createImprovementSubmission({
        createdBy: user.id,
        prompt,
        idempotencyKey,
      });
    } catch (error) {
      if (error instanceof ImprovementIdempotencyConflictError) throw error;
      throw new ImprovementDeliveryError(
        "The request was saved, but GitHub delivery failed. Check the integration and retry with the same Idempotency-Key.",
        idempotencyKey,
      );
    }

    const status = submission.reused ? 200 : submission.delivery.mode === "github" ? 201 : 202;
    return NextResponse.json(
      {
        request: serializeImprovementRequest(submission.request, submission.delivery),
        idempotencyKey,
        reused: submission.reused,
        configuration: { githubConfigured: hasGitHubCredentials() },
      },
      { status, headers: { "Idempotency-Key": idempotencyKey } },
    );
  } catch (error) {
    if (error instanceof ImprovementDeliveryError) {
      return NextResponse.json(
        { error: { message: error.message }, idempotencyKey: error.idempotencyKey },
        { status: error.status, headers: { "Idempotency-Key": error.idempotencyKey } },
      );
    }
    return jsonError(error);
  }
}
