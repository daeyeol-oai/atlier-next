import "server-only";

export const DEFAULT_GITHUB_REPOSITORY = "daeyeol-oai/atlier-next";

export type GitHubRepository = {
  owner: string;
  repo: string;
  fullName: string;
};

export function getGitHubRepository(): GitHubRepository {
  const configured = process.env.GITHUB_REPOSITORY?.trim() || DEFAULT_GITHUB_REPOSITORY;
  const [owner, repo, extra] = configured.split("/");
  if (!owner || !repo || extra) {
    throw new Error("GITHUB_REPOSITORY must use the owner/repository format.");
  }
  return { owner, repo, fullName: `${owner}/${repo}` };
}

export function hasGitHubCredentials(): boolean {
  const hasToken = Boolean((process.env.GITHUB_TOKEN || process.env.GH_TOKEN)?.trim());
  const hasApp = Boolean(
    process.env.GITHUB_APP_ID?.trim() &&
      process.env.GITHUB_APP_INSTALLATION_ID?.trim() &&
      process.env.GITHUB_APP_PRIVATE_KEY?.trim(),
  );
  return hasToken || hasApp;
}
