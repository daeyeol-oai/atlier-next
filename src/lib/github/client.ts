import "server-only";

import { createSign } from "node:crypto";

import { getGitHubRepository } from "@/lib/github/config";
import type { GitHubLabelDefinition } from "@/lib/github/labels";

const GITHUB_API = "https://api.github.com";
const API_VERSION = "2022-11-28";

type CachedInstallationToken = {
  token: string;
  expiresAt: number;
};

let cachedInstallationToken: CachedInstallationToken | undefined;

export class GitHubApiError extends Error {
  readonly status: number;
  readonly requestId?: string;

  constructor(message: string, status: number, requestId?: string) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.requestId = requestId;
  }
}

function encodeBase64Url(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function createAppJwt(appId: string, privateKey: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = encodeBase64Url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }));
  const unsignedToken = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedToken);
  signer.end();
  const signature = signer.sign(privateKey.replace(/\\n/g, "\n"), "base64url");
  return `${unsignedToken}.${signature}`;
}

async function getInstallationToken(): Promise<string> {
  if (cachedInstallationToken && cachedInstallationToken.expiresAt - Date.now() > 60_000) {
    return cachedInstallationToken.token;
  }

  const appId = process.env.GITHUB_APP_ID?.trim();
  const installationId = process.env.GITHUB_APP_INSTALLATION_ID?.trim();
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY?.trim();
  if (!appId || !installationId || !privateKey) {
    throw new Error("GitHub App credentials are incomplete.");
  }

  const response = await fetch(`${GITHUB_API}/app/installations/${installationId}/access_tokens`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${createAppJwt(appId, privateKey)}`,
      "User-Agent": "atlier-admin",
      "X-GitHub-Api-Version": API_VERSION,
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new GitHubApiError(
      "Unable to create a GitHub App installation token.",
      response.status,
      response.headers.get("x-github-request-id") || undefined,
    );
  }

  const body = (await response.json()) as { token: string; expires_at: string };
  cachedInstallationToken = {
    token: body.token,
    expiresAt: new Date(body.expires_at).getTime(),
  };
  return body.token;
}

async function getGitHubToken(): Promise<string> {
  const directToken = (process.env.GITHUB_TOKEN || process.env.GH_TOKEN)?.trim();
  if (directToken) return directToken;
  return getInstallationToken();
}

export async function githubRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getGitHubToken();
  const response = await fetch(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "atlier-admin",
      "X-GitHub-Api-Version": API_VERSION,
      ...init.headers,
    },
    signal: init.signal || AbortSignal.timeout(12_000),
  });

  if (!response.ok) {
    const requestId = response.headers.get("x-github-request-id") || undefined;
    throw new GitHubApiError(`GitHub request failed with status ${response.status}.`, response.status, requestId);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function ensureGitHubLabels(definitions: GitHubLabelDefinition[]): Promise<void> {
  const { owner, repo } = getGitHubRepository();
  const existing = await githubRequest<Array<{ name: string }>>(
    `/repos/${owner}/${repo}/labels?per_page=100`,
  );
  const existingNames = new Set(existing.map((label) => label.name));

  await Promise.all(
    definitions
      .filter((definition) => !existingNames.has(definition.name))
      .map(async (definition) => {
        try {
          await githubRequest(`/repos/${owner}/${repo}/labels`, {
            method: "POST",
            body: JSON.stringify(definition),
          });
        } catch (error) {
          // Concurrent first-run requests may both observe a missing label.
          if (!(error instanceof GitHubApiError) || error.status !== 422) throw error;
        }
      }),
  );
}
