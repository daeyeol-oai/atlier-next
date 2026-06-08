export const IMPROVEMENT_PROMPT_MIN_LENGTH = 12;
export const IMPROVEMENT_PROMPT_MAX_LENGTH = 4_000;

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const SECRET_PATTERNS: Array<{ code: string; pattern: RegExp }> = [
  { code: "openai_api_key", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { code: "github_token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/ },
  { code: "private_key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { code: "aws_access_key", pattern: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/ },
];

export type ImprovementInput = {
  prompt: string;
};

export class ImprovementValidationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "ImprovementValidationError";
    this.code = code;
    this.status = status;
  }
}

function normalizePrompt(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\t ]+$/gm, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

export function parseImprovementInput(value: unknown): ImprovementInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ImprovementValidationError("invalid_body", "A JSON object is required.");
  }

  const promptValue = (value as Record<string, unknown>).prompt;
  if (typeof promptValue !== "string") {
    throw new ImprovementValidationError("invalid_prompt", "The improvement request must be text.");
  }

  const prompt = normalizePrompt(promptValue);
  if (prompt.length < IMPROVEMENT_PROMPT_MIN_LENGTH) {
    throw new ImprovementValidationError(
      "prompt_too_short",
      `Describe the improvement in at least ${IMPROVEMENT_PROMPT_MIN_LENGTH} characters.`,
    );
  }
  if (prompt.length > IMPROVEMENT_PROMPT_MAX_LENGTH) {
    throw new ImprovementValidationError(
      "prompt_too_long",
      `Keep the improvement request under ${IMPROVEMENT_PROMPT_MAX_LENGTH} characters.`,
    );
  }
  if (/[^\P{C}\n\t]/u.test(prompt)) {
    throw new ImprovementValidationError(
      "invalid_characters",
      "The improvement request contains unsupported control characters.",
    );
  }

  for (const secret of SECRET_PATTERNS) {
    if (secret.pattern.test(prompt)) {
      throw new ImprovementValidationError(
        "secret_detected",
        `Remove the detected ${secret.code.replaceAll("_", " ")} before submitting.`,
      );
    }
  }

  return { prompt };
}

export function parseIdempotencyKey(value: string | null): string | undefined {
  if (!value) return undefined;
  const key = value.trim();
  if (!IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new ImprovementValidationError(
      "invalid_idempotency_key",
      "Idempotency-Key must be 8-128 characters using letters, numbers, dot, colon, underscore, or hyphen.",
    );
  }
  return key;
}
