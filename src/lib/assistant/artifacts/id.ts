import "server-only";

import { createHash } from "node:crypto";

export function artifactId(kind: string, bytes: Uint8Array) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 24);
  return `art_${kind}_${hash}`;
}

export function safeArtifactFileName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96);
}
