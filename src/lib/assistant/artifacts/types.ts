import { z } from "zod";

export const artifactKindSchema = z.enum(["invoice", "comparison_report"]);

export const generatedArtifactSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  kind: artifactKindSchema,
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  title: z.string().min(1),
  createdAt: z.string().datetime(),
  bytes: z.instanceof(Uint8Array),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export type GeneratedArtifact = z.infer<typeof generatedArtifactSchema>;

export type StoredArtifact = Omit<GeneratedArtifact, "bytes"> & {
  byteLength: number;
  downloadUrl: string;
};
