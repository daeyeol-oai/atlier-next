import { labelDefinitions } from "../../../scripts/github/label-definitions.mjs";

export type GitHubLabelDefinition = {
  name: string;
  color: string;
  description: string;
};

export const githubLabelDefinitions: GitHubLabelDefinition[] =
  labelDefinitions.map((definition) => ({ ...definition }));

export const improvementIntakeLabels = [
  "source:admin",
  "type:improvement",
  "triage:requested",
] as const;
