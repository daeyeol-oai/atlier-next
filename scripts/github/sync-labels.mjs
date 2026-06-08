import { pathToFileURL } from "node:url";

import { labelDefinitions } from "./label-definitions.mjs";

const API_VERSION = "2022-11-28";

class GitHubLabelError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "GitHubLabelError";
    this.status = status;
  }
}

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

async function githubRequest(path, init = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${requiredEnv("GITHUB_TOKEN")}`,
      "Content-Type": "application/json",
      "User-Agent": "atlier-label-sync",
      "X-GitHub-Api-Version": API_VERSION,
      ...init.headers,
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new GitHubLabelError(
      `GitHub label request failed with status ${response.status}.`,
      response.status,
    );
  }
  if (response.status === 204) return undefined;
  return response.json();
}

export async function syncLabels() {
  const [owner, repo, extra] = requiredEnv("GITHUB_REPOSITORY").split("/");
  if (!owner || !repo || extra) throw new Error("GITHUB_REPOSITORY must use owner/repository format.");
  const existing = await githubRequest(`/repos/${owner}/${repo}/labels?per_page=100`);
  const byName = new Map(existing.map((label) => [label.name, label]));

  for (const definition of labelDefinitions) {
    const current = byName.get(definition.name);
    if (!current) {
      try {
        await githubRequest(`/repos/${owner}/${repo}/labels`, {
          method: "POST",
          body: JSON.stringify(definition),
        });
      } catch (error) {
        // A concurrent first-run workflow may have created the same label.
        if (!(error instanceof GitHubLabelError) || error.status !== 422) {
          throw error;
        }
      }
      continue;
    }

    if (
      String(current.color).toUpperCase() !== definition.color.toUpperCase() ||
      (current.description || "") !== definition.description
    ) {
      await githubRequest(`/repos/${owner}/${repo}/labels/${encodeURIComponent(definition.name)}`, {
        method: "PATCH",
        body: JSON.stringify({ color: definition.color, description: definition.description }),
      });
    }
  }
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] || "").href;
if (isMain) {
  syncLabels().catch((error) => {
    console.error(error instanceof Error ? error.message : "Label sync failed.");
    process.exitCode = 1;
  });
}
