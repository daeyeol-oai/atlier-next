import "server-only";

import { getGitHubRepository, hasGitHubCredentials } from "@/lib/github/config";
import { ensureGitHubLabels, githubRequest } from "@/lib/github/client";
import { githubLabelDefinitions, improvementIntakeLabels } from "@/lib/github/labels";
import {
  createImprovementRequest,
  getImprovementRequestById,
  getImprovementRequestByIdempotencyKey,
  listImprovementRequests,
  updateImprovementRequest,
  type SiteImprovementRequest,
} from "@/lib/db/improvements";

const REQUEST_MARKER_PREFIX = "atlier:site-improvement";
const GENERATED_SPEC_START = "<!-- atlier:generated-spec:start -->";
const GENERATED_SPEC_END = "<!-- atlier:generated-spec:end -->";

type GitHubIssue = {
  number: number;
  html_url: string;
  title: string;
  body: string | null;
  labels?: Array<string | { name: string }>;
  pull_request?: unknown;
};

export type ImprovementIssueResult = {
  mode: "github" | "queued";
  repository: string;
  requestId: string;
  title: string;
  body: string;
  labels: string[];
  issueNumber?: number;
  issueUrl?: string;
};

export type PersistedImprovementSubmission = {
  request: SiteImprovementRequest;
  delivery: ImprovementIssueResult;
  reused: boolean;
};

export class ImprovementIdempotencyConflictError extends Error {
  readonly status = 409;

  constructor() {
    super("This Idempotency-Key was already used for a different improvement request.");
    this.name = "ImprovementIdempotencyConflictError";
  }
}

const improvementDeliveryState = globalThis as typeof globalThis & {
  __atlierImprovementDeliveries?: Map<string, Promise<PersistedImprovementSubmission>>;
};
const improvementDeliveries =
  improvementDeliveryState.__atlierImprovementDeliveries ??
  new Map<string, Promise<PersistedImprovementSubmission>>();
improvementDeliveryState.__atlierImprovementDeliveries = improvementDeliveries;

function neutralizeMentions(value: string): string {
  return value.replace(/@(?=[A-Za-z0-9_-])/g, "@\u200b");
}

function safeMarkerId(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]/g, "-").slice(0, 128);
}

function createTitle(prompt: string): string {
  const firstLine = prompt.split("\n").find((line) => line.trim())?.trim() || "Site improvement";
  const firstSentence = firstLine.split(/(?<=[.!?。！？])\s+/u)[0] || firstLine;
  const shortened = Array.from(firstSentence).slice(0, 76).join("");
  return shortened.length < firstSentence.length ? `${shortened}…` : shortened;
}

function quoteRequest(prompt: string): string {
  return neutralizeMentions(prompt)
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split("\n")
    .map((line) => `> ${line || " "}`)
    .join("\n");
}

export function improvementRequestMarker(requestId: string): string {
  return `<!-- ${REQUEST_MARKER_PREFIX}:${safeMarkerId(requestId)} -->`;
}

export function buildImprovementIssue(requestId: string, prompt: string): Omit<ImprovementIssueResult, "mode" | "repository"> {
  const title = createTitle(prompt);
  const marker = improvementRequestMarker(requestId);
  const body = `${marker}
## Site improvement request

Submitted from the authenticated ATLIER administration workspace.

### Original request

${quoteRequest(prompt)}

### Intake

- Source: ATLIER admin
- Request ID: \`${safeMarkerId(requestId)}\`
- Triage: automated specification requested

${GENERATED_SPEC_START}
_Specification triage is queued._
${GENERATED_SPEC_END}`;

  return {
    requestId,
    title,
    body,
    labels: [...improvementIntakeLabels],
  };
}

async function findExistingIssue(marker: string): Promise<GitHubIssue | undefined> {
  const { owner, repo } = getGitHubRepository();
  const issues = await githubRequest<GitHubIssue[]>(
    `/repos/${owner}/${repo}/issues?state=all&sort=created&direction=desc&per_page=100`,
  );
  return issues.find((issue) => !issue.pull_request && issue.body?.includes(marker));
}

export async function submitImprovementIssue(requestId: string, prompt: string): Promise<ImprovementIssueResult> {
  const repository = getGitHubRepository();
  const issueDraft = buildImprovementIssue(requestId, prompt);

  if (!hasGitHubCredentials()) {
    return { mode: "queued", repository: repository.fullName, ...issueDraft };
  }

  await ensureGitHubLabels(
    githubLabelDefinitions.filter((definition) =>
      improvementIntakeLabels.includes(definition.name as (typeof improvementIntakeLabels)[number]),
    ),
  );

  const marker = improvementRequestMarker(requestId);
  const existing = await findExistingIssue(marker);
  if (existing) {
    return {
      mode: "github",
      repository: repository.fullName,
      ...issueDraft,
      issueNumber: existing.number,
      issueUrl: existing.html_url,
    };
  }

  const issue = await githubRequest<GitHubIssue>(
    `/repos/${repository.owner}/${repository.repo}/issues`,
    {
      method: "POST",
      body: JSON.stringify({
        title: issueDraft.title,
        body: issueDraft.body,
        labels: issueDraft.labels,
      }),
    },
  );

  return {
    mode: "github",
    repository: repository.fullName,
    ...issueDraft,
    issueNumber: issue.number,
    issueUrl: issue.html_url,
  };
}

export async function createImprovementSubmission(input: {
  createdBy: string;
  prompt: string;
  idempotencyKey: string;
}): Promise<PersistedImprovementSubmission> {
  const prior = getImprovementRequestByIdempotencyKey(input.idempotencyKey);
  if (prior && (prior.prompt !== input.prompt || prior.createdBy !== input.createdBy)) {
    throw new ImprovementIdempotencyConflictError();
  }
  const request =
    prior ||
    createImprovementRequest({
      createdBy: input.createdBy,
      prompt: input.prompt,
      idempotencyKey: input.idempotencyKey,
    });

  const issueDraft = buildImprovementIssue(request.id, request.prompt);
  if (request.status === "ISSUE_CREATED" && request.githubIssueNumber && request.githubIssueUrl) {
    return {
      request,
      delivery: {
        mode: "github",
        repository: getGitHubRepository().fullName,
        ...issueDraft,
        issueNumber: request.githubIssueNumber,
        issueUrl: request.githubIssueUrl,
      },
      reused: true,
    };
  }

  const activeDelivery = improvementDeliveries.get(request.id);
  if (activeDelivery) {
    const result = await activeDelivery;
    return { ...result, reused: true };
  }

  const deliveryTask = (async (): Promise<PersistedImprovementSubmission> => {
    try {
      const delivery = await submitImprovementIssue(request.id, request.prompt);
      const updated = updateImprovementRequest(request.id, {
        status: delivery.mode === "github" ? "ISSUE_CREATED" : "DRAFT",
        githubIssueNumber: delivery.issueNumber ?? null,
        githubIssueUrl: delivery.issueUrl ?? null,
        title: delivery.title,
        error: null,
      });
      if (!updated) throw new Error("Improvement request disappeared during submission.");
      return { request: updated, delivery, reused: Boolean(prior) };
    } catch (error) {
      updateImprovementRequest(request.id, {
        status: "FAILED",
        error: "GitHub issue creation failed. Retry after checking the integration configuration.",
      });
      throw error;
    }
  })();
  improvementDeliveries.set(request.id, deliveryTask);
  try {
    return await deliveryTask;
  } finally {
    if (improvementDeliveries.get(request.id) === deliveryTask) {
      improvementDeliveries.delete(request.id);
    }
  }
}

function extractGeneratedSpec(body: string | null): string | null {
  if (!body) return null;
  const start = body.indexOf(GENERATED_SPEC_START);
  const end = body.indexOf(GENERATED_SPEC_END, start + GENERATED_SPEC_START.length);
  if (start === -1 || end === -1) return null;
  const spec = body.slice(start + GENERATED_SPEC_START.length, end).trim();
  if (!spec || spec === "_Specification triage is queued._") return null;
  return spec;
}

export async function refreshImprovementRequest(id: string): Promise<SiteImprovementRequest | null> {
  const request = getImprovementRequestById(id);
  if (!request || !request.githubIssueNumber || !hasGitHubCredentials()) return request;

  const repository = getGitHubRepository();
  const issue = await githubRequest<GitHubIssue>(
    `/repos/${repository.owner}/${repository.repo}/issues/${request.githubIssueNumber}`,
  );
  const labels = new Set(
    (issue.labels || []).map((label) => (typeof label === "string" ? label : label.name)),
  );
  const specMarkdown = extractGeneratedSpec(issue.body);

  let status = request.status;
  let error = request.error;
  if (labels.has("triage:failed")) {
    status = "FAILED";
    error = "Automated specification triage failed. Open the issue for retry details.";
  } else if (labels.has("triage:needs-input")) {
    status = "DRAFT";
    error = null;
  } else if (labels.has("triage:ready")) {
    status = "SPEC_READY";
    error = null;
  } else if (
    labels.has("triage:running") ||
    labels.has("triage:requested") ||
    specMarkdown
  ) {
    status = "TRIAGING";
    error = null;
  }

  return updateImprovementRequest(request.id, {
    status,
    title: issue.title,
    specMarkdown,
    error,
  });
}

export function getImprovementSubmission(id: string): SiteImprovementRequest | null {
  return getImprovementRequestById(id);
}

export function listImprovementSubmissions(limit = 50): SiteImprovementRequest[] {
  return listImprovementRequests({ limit });
}
