import { tool } from "@openai/agents";

import type {
  AssistantToolProfile,
  AssistantToolResult,
  AssistantToolRole,
} from "./contracts";
import type { AssistantToolExecutor } from "./executor";
import { getAssistantToolDefinitions } from "./registry";

export type CreateAgentToolsOptions = {
  executor: AssistantToolExecutor;
  profile: AssistantToolProfile;
  role: AssistantToolRole;
  includeDeferred?: boolean;
  enableResponsesToolSearch?: boolean;
  useSdkApprovals?: boolean;
  onResult?: (result: AssistantToolResult) => void | Promise<void>;
};

/**
 * Builds Agents SDK function tools from the same registry used by Realtime.
 * The executor remains the single authorization, validation, and audit boundary.
 */
export function createAgentFunctionTools(
  options: CreateAgentToolsOptions,
) {
  return getAssistantToolDefinitions({
    profile: options.profile,
    role: options.role,
    includeDeferred: options.includeDeferred,
  }).map((definition) =>
    tool({
      name: definition.name,
      description: definition.description,
      parameters: definition.inputSchema,
      strict: true,
      deferLoading:
        Boolean(options.enableResponsesToolSearch) &&
        options.profile === "delegate" &&
        definition.deferInResponses,
      needsApproval:
        Boolean(options.useSdkApprovals) && definition.requiresConfirmation,
      execute: async (input) => {
        const result = await options.executor(definition.name, input);
        await options.onResult?.(result);
        return JSON.stringify(result);
      },
    }),
  );
}

export function createRealtimeFunctionTools(options: {
  executor: AssistantToolExecutor;
  role: AssistantToolRole;
  includeDeferred?: boolean;
  onResult?: (result: AssistantToolResult) => void | Promise<void>;
}) {
  return createAgentFunctionTools({
    ...options,
    profile: options.role === "admin" ? "admin" : "realtime",
    // Realtime does not use Responses tool search/defer_loading.
    useSdkApprovals: false,
  });
}
