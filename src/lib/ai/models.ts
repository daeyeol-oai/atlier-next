export const OPENAI_MODELS = {
  realtime: "gpt-realtime-2",
  reasoning: "gpt-5.5",
  image: "gpt-image-2",
} as const;

export const REALTIME_REASONING_EFFORT = "low" as const;
export const DELEGATE_REASONING_EFFORT = "medium" as const;

// Multi-turn reasoning runs need the encrypted reasoning item when response
// storage is disabled, otherwise a later tool turn cannot replay the item.
export const PRIVATE_REASONING_MODEL_SETTINGS = {
  store: false,
  providerData: {
    include: ["reasoning.encrypted_content"],
  },
};
