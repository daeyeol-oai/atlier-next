import "server-only";

import OpenAI from "openai";

let client: OpenAI | undefined;

export function hasOpenAIKey() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function isOpenAIDemoMode() {
  if (process.env.OPENAI_DEMO_MODE === "1") return true;
  return process.env.NODE_ENV !== "production" && !hasOpenAIKey();
}

export function getOpenAIClient() {
  if (!hasOpenAIKey()) {
    throw new Error(
      "OPENAI_API_KEY is unavailable. Set it on the server or use demo mode.",
    );
  }

  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}
