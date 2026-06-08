import "server-only";

import type { SiteImprovementRequest } from "@/lib/db/improvements";
import { getGitHubRepository } from "@/lib/github/config";
import {
  buildImprovementIssue,
  type ImprovementIssueResult,
} from "@/lib/github/improvements";

export function serializeImprovementRequest(
  request: SiteImprovementRequest,
  delivery?: ImprovementIssueResult,
) {
  const preview = delivery || {
    mode: request.githubIssueUrl ? ("github" as const) : ("queued" as const),
    repository: getGitHubRepository().fullName,
    ...buildImprovementIssue(request.id, request.prompt),
    issueNumber: request.githubIssueNumber ?? undefined,
    issueUrl: request.githubIssueUrl ?? undefined,
  };

  return {
    id: request.id,
    prompt: request.prompt,
    status: request.status,
    mode: preview.mode,
    repository: preview.repository,
    title: request.title || preview.title,
    issueNumber: request.githubIssueNumber,
    issueUrl: request.githubIssueUrl,
    specTitle: request.status === "SPEC_READY" ? request.title : null,
    spec: request.specMarkdown,
    acceptanceCriteria: null,
    error: request.error,
    preview: {
      title: preview.title,
      body: preview.body,
      labels: preview.labels,
    },
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}
