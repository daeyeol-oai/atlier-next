import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as createImprovement } from "@/app/api/admin/improvements/route";
import { hashPassword } from "@/lib/auth/password";
import { createSession, SESSION_COOKIE } from "@/lib/auth/session";
import { createDatabase } from "@/lib/db/client";
import { createUser } from "@/lib/db/users";
import {
  adoptServerImprovementKey,
  getOrCreateImprovementAttempt,
  normalizeImprovementAttemptPrompt,
} from "@/lib/github/idempotency";
import { parseImprovementInput } from "@/lib/validation/improvement";

const PROMPT = "Make the mobile material comparison easier to review.";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("improvement attempt idempotency", () => {
  it("reuses one key for the same normalized prompt and rotates it after an edit", () => {
    const createKey = vi
      .fn<() => string>()
      .mockReturnValueOnce("improvement-key-0001")
      .mockReturnValueOnce("improvement-key-0002");
    const first = getOrCreateImprovementAttempt(
      null,
      `  ${PROMPT}\r\n\r\n\r\n\r\nKeep the selection visible.  `,
      createKey,
    );
    const retry = getOrCreateImprovementAttempt(
      first,
      `${PROMPT}\n\n\nKeep the selection visible.`,
      createKey,
    );
    const edited = getOrCreateImprovementAttempt(
      retry,
      `${PROMPT}\n\n\nKeep the selection visible at checkout.`,
      createKey,
    );

    expect(retry).toBe(first);
    expect(retry.key).toBe("improvement-key-0001");
    expect(edited).toEqual({
      prompt: `${PROMPT}\n\n\nKeep the selection visible at checkout.`,
      key: "improvement-key-0002",
    });
    expect(createKey).toHaveBeenCalledTimes(2);
  });

  it("uses the same prompt normalization contract as the server validator", () => {
    const input = ` ${PROMPT}  \r\n\r\n\r\n\r\nKeep the selection visible.\t `;

    expect(normalizeImprovementAttemptPrompt(input)).toBe(
      parseImprovementInput({ prompt: input }).prompt,
    );
  });

  it("adopts a server-issued key for later retries without changing the prompt", () => {
    const attempt = { prompt: PROMPT, key: "temporary-key" };

    expect(adoptServerImprovementKey(attempt, " server-key-0001 ")).toEqual({
      prompt: PROMPT,
      key: "server-key-0001",
    });
    expect(adoptServerImprovementKey(attempt, "   ")).toBe(attempt);
    expect(adoptServerImprovementKey(attempt, null)).toBe(attempt);
  });
});

describe("improvement API retries", () => {
  let db: DatabaseSync;
  let adminToken: string;

  beforeEach(() => {
    db = createDatabase(":memory:");
    globalThis.__atlierDatabase = db;
    const admin = createUser(
      {
        email: `improvement-admin-${crypto.randomUUID()}@example.com`,
        name: "Improvement Admin",
        passwordHash: hashPassword("ImprovementAdmin!2026"),
        role: "ADMIN",
      },
      db,
    );
    adminToken = createSession(admin.id, {}, db).token;
    vi.stubEnv("GITHUB_TOKEN", "");
    vi.stubEnv("GH_TOKEN", "");
    vi.stubEnv("GITHUB_APP_ID", "");
    vi.stubEnv("GITHUB_APP_INSTALLATION_ID", "");
    vi.stubEnv("GITHUB_APP_PRIVATE_KEY", "");
  });

  afterEach(() => {
    globalThis.__atlierDatabase = undefined;
    db.close();
  });

  function request(prompt: string, idempotencyKey?: string): Request {
    return new Request("https://atlier.test/api/admin/improvements", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://atlier.test",
        cookie: `${SESSION_COOKIE}=${encodeURIComponent(adminToken)}`,
        ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      },
      body: JSON.stringify({ prompt }),
    });
  }

  it("returns the persisted request for same-key retries and rejects changed input", async () => {
    const key = "improvement-retry-0001";
    const firstResponse = await createImprovement(request(PROMPT, key));
    const firstPayload = await firstResponse.json();
    const retryResponse = await createImprovement(request(PROMPT, key));
    const retryPayload = await retryResponse.json();
    const conflictResponse = await createImprovement(
      request(`${PROMPT} Add a sticky summary.`, key),
    );
    const count = db
      .prepare("SELECT COUNT(*) AS count FROM site_improvement_requests")
      .get() as { count: number };

    expect(firstResponse.status).toBe(202);
    expect(retryResponse.status).toBe(200);
    expect(retryPayload).toMatchObject({
      idempotencyKey: key,
      reused: true,
      request: { id: firstPayload.request.id, status: "DRAFT" },
    });
    expect(conflictResponse.status).toBe(409);
    expect(count.count).toBe(1);
  });

  it("recovers a failed delivery with the echoed key and never creates a duplicate issue", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-github-token");
    const fetchMock = vi.fn(
      async (
        input: RequestInfo | URL,
        init?: RequestInit,
      ): Promise<Response> => {
        void input;
        void init;
        return jsonResponse({ message: "Unavailable" }, 503);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const failedResponse = await createImprovement(request(PROMPT));
    const failedPayload = await failedResponse.json();
    const key = failedResponse.headers.get("idempotency-key");
    const failedRow = db
      .prepare("SELECT id, status FROM site_improvement_requests")
      .get() as { id: string; status: string };

    expect(failedResponse.status).toBe(502);
    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    expect(failedPayload.idempotencyKey).toBe(key);
    expect(failedRow.status).toBe("FAILED");

    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/labels?per_page=100")) {
        return jsonResponse([
          { name: "source:admin" },
          { name: "type:improvement" },
          { name: "triage:requested" },
        ]);
      }
      if (url.includes("/issues?state=all")) return jsonResponse([]);
      if (url.endsWith("/issues") && init?.method === "POST") {
        return jsonResponse({
          number: 71,
          html_url: "https://github.com/daeyeol-oai/atlier-next/issues/71",
        }, 201);
      }
      throw new Error(`Unexpected GitHub request: ${init?.method || "GET"} ${url}`);
    });

    const retryResponse = await createImprovement(request(PROMPT, key!));
    const retryPayload = await retryResponse.json();
    const issuePostsAfterRecovery = fetchMock.mock.calls.filter(
      ([input, init]) => String(input).endsWith("/issues") && init?.method === "POST",
    ).length;
    const replayResponse = await createImprovement(request(PROMPT, key!));
    const replayPayload = await replayResponse.json();
    const issuePostsAfterReplay = fetchMock.mock.calls.filter(
      ([input, init]) => String(input).endsWith("/issues") && init?.method === "POST",
    ).length;
    const rows = db
      .prepare("SELECT id, status, github_issue_number FROM site_improvement_requests")
      .all() as Array<{
      id: string;
      status: string;
      github_issue_number: number | null;
    }>;

    expect(retryResponse.status).toBe(200);
    expect(retryPayload).toMatchObject({
      idempotencyKey: key,
      reused: true,
      request: {
        id: failedRow.id,
        status: "ISSUE_CREATED",
        issueNumber: 71,
      },
    });
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.request.id).toBe(failedRow.id);
    expect(issuePostsAfterRecovery).toBe(1);
    expect(issuePostsAfterReplay).toBe(1);
    expect(rows).toEqual([
      { id: failedRow.id, status: "ISSUE_CREATED", github_issue_number: 71 },
    ]);
  });

  it("coalesces concurrent same-key deliveries into one GitHub issue", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-github-token");
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = String(input);
        if (url.endsWith("/labels?per_page=100")) {
          return jsonResponse([
            { name: "source:admin" },
            { name: "type:improvement" },
            { name: "triage:requested" },
          ]);
        }
        if (url.includes("/issues?state=all")) return jsonResponse([]);
        if (url.endsWith("/issues") && init?.method === "POST") {
          await new Promise((resolve) => setTimeout(resolve, 20));
          return jsonResponse(
            {
              number: 72,
              html_url: "https://github.com/daeyeol-oai/atlier-next/issues/72",
            },
            201,
          );
        }
        throw new Error(`Unexpected GitHub request: ${init?.method || "GET"} ${url}`);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const key = "improvement-concurrent-0001";
    const [firstResponse, secondResponse] = await Promise.all([
      createImprovement(request(PROMPT, key)),
      createImprovement(request(PROMPT, key)),
    ]);
    const [firstPayload, secondPayload] = await Promise.all([
      firstResponse.json(),
      secondResponse.json(),
    ]);
    const issuePosts = fetchMock.mock.calls.filter(
      ([input, init]) => String(input).endsWith("/issues") && init?.method === "POST",
    );

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(200);
    expect(firstPayload.request.issueNumber).toBe(72);
    expect(secondPayload.request.id).toBe(firstPayload.request.id);
    expect(issuePosts).toHaveLength(1);
  });
});
