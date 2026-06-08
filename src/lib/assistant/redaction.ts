const SENSITIVE_KEY = /(^|_)(api_?key|authorization|bearer|client_?secret|password|passwd|token|access_?token|refresh_?token|card_?number|security_?code|cvv|cvc|pin)($|_)/i;

const TEXT_PATTERNS: Array<[RegExp, string]> = [
  [/\bsk-(?:proj-)?[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_OPENAI_KEY]"],
  [/\bBearer\s+[A-Za-z0-9._~+\/-]+=*\b/gi, "Bearer [REDACTED]"],
  [
    /\b(?:\d[ -]*?){13,19}\b/g,
    "[REDACTED_PAYMENT_CARD]",
  ],
  [
    /\b(password|passwd|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|security[_ -]?code|cvv|cvc)\s*[:=]\s*([^\s,;]+)/gi,
    "$1: [REDACTED]",
  ],
];

export function redactSensitiveText(value: string) {
  return TEXT_PATTERNS.reduce(
    (current, [pattern, replacement]) => current.replace(pattern, replacement),
    value,
  );
}

export function redactSensitiveValue(
  value: unknown,
  seen: WeakSet<object> = new WeakSet(),
): unknown {
  if (typeof value === "string") return redactSensitiveText(value);
  if (value === null || typeof value !== "object") return value;

  if (seen.has(value)) return "[REDACTED_CIRCULAR_REFERENCE]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveValue(item, seen));
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_KEY.test(key)
        ? "[REDACTED]"
        : redactSensitiveValue(entry, seen),
    ]),
  );
}
