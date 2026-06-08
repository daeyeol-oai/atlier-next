const REDIRECT_BASE = "https://atlier.internal";

export function safeInternalRedirect(value: string | null | undefined) {
  const candidate = value?.trim();
  if (
    !candidate ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(candidate)
  ) {
    return undefined;
  }
  try {
    const resolved = new URL(candidate, REDIRECT_BASE);
    if (resolved.origin !== REDIRECT_BASE) return undefined;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return undefined;
  }
}
