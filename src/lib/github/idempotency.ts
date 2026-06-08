export type ImprovementIdempotencyAttempt = {
  prompt: string;
  key: string;
};

export function normalizeImprovementAttemptPrompt(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\t ]+$/gm, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

export function getOrCreateImprovementAttempt(
  current: ImprovementIdempotencyAttempt | null,
  prompt: string,
  createKey: () => string,
): ImprovementIdempotencyAttempt {
  const normalizedPrompt = normalizeImprovementAttemptPrompt(prompt);
  if (current?.prompt === normalizedPrompt) return current;
  return { prompt: normalizedPrompt, key: createKey() };
}

export function adoptServerImprovementKey(
  attempt: ImprovementIdempotencyAttempt,
  serverKey: string | null | undefined,
): ImprovementIdempotencyAttempt {
  const key = serverKey?.trim();
  return key ? { ...attempt, key } : attempt;
}
