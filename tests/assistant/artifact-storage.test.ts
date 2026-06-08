import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  MAX_ARTIFACT_BYTES,
  MAX_GUEST_ARTIFACT_COUNT,
  MAX_GUEST_ARTIFACT_BYTES,
  persistGeneratedArtifact,
} from "@/lib/assistant/artifacts/store";
import type { GeneratedArtifact } from "@/lib/assistant/artifacts/types";
import {
  createConversation,
  getGeneratedDocumentStorageUsage,
} from "@/lib/db/agent";
import { createDatabase } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth/password";
import { createUser } from "@/lib/db/users";

function artifact(
  conversationId: string,
  id: string,
  byteLength: number,
): GeneratedArtifact {
  return {
    id,
    conversationId,
    kind: "comparison_report",
    fileName: `${id}.pdf`,
    mimeType: "application/pdf",
    title: `Report ${id}`,
    createdAt: "2026-06-08T09:00:00.000Z",
    bytes: new Uint8Array(byteLength),
    metadata: { fixture: true },
  };
}

describe("assistant artifact storage limits", () => {
  let db: DatabaseSync;
  let conversationId: string;

  beforeEach(() => {
    db = createDatabase(":memory:");
    conversationId = createConversation({ channel: "REALTIME" }, db).id;
  });

  afterEach(() => {
    db.close();
  });

  it("deduplicates the same content hash inside one conversation", async () => {
    const generated = artifact(conversationId, "art_report_same", 128);
    const first = await persistGeneratedArtifact({ artifact: generated }, db);
    const second = await persistGeneratedArtifact({ artifact: generated }, db);

    expect(second.id).toBe(first.id);
    expect(getGeneratedDocumentStorageUsage({ conversationId }, db)).toBe(128);
  });

  it("rejects a single generated document above the byte limit", async () => {
    await expect(
      persistGeneratedArtifact(
        {
          artifact: artifact(
            conversationId,
            "art_report_oversize",
            MAX_ARTIFACT_BYTES + 1,
          ),
        },
        db,
      ),
    ).rejects.toMatchObject({ status: 413 });
  });

  it("caps cumulative guest storage for a conversation", async () => {
    await persistGeneratedArtifact(
      {
        artifact: artifact(
          conversationId,
          "art_report_one",
          MAX_ARTIFACT_BYTES,
        ),
      },
      db,
    );
    await persistGeneratedArtifact(
      {
        artifact: artifact(
          conversationId,
          "art_report_two",
          MAX_ARTIFACT_BYTES,
        ),
      },
      db,
    );
    await persistGeneratedArtifact(
      {
        artifact: artifact(
          conversationId,
          "art_report_three",
          MAX_GUEST_ARTIFACT_BYTES - MAX_ARTIFACT_BYTES * 2,
        ),
      },
      db,
    );

    await expect(
      persistGeneratedArtifact(
        { artifact: artifact(conversationId, "art_report_four", 1) },
        db,
      ),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("caps the number of tiny guest documents", async () => {
    for (let index = 0; index < MAX_GUEST_ARTIFACT_COUNT; index += 1) {
      await persistGeneratedArtifact(
        { artifact: artifact(conversationId, `art_tiny_${index}`, 0) },
        db,
      );
    }

    await expect(
      persistGeneratedArtifact(
        { artifact: artifact(conversationId, "art_tiny_overflow", 0) },
        db,
      ),
    ).rejects.toMatchObject({ status: 429 });
  });

  it("deduplicates an authenticated document across conversations", async () => {
    const user = createUser(
      {
        email: "artifact-owner@example.com",
        name: "Artifact Owner",
        passwordHash: hashPassword("ArtifactOwner!2026"),
      },
      db,
    );
    const firstConversation = createConversation(
      { channel: "REALTIME", userId: user.id },
      db,
    );
    const secondConversation = createConversation(
      { channel: "REALTIME", userId: user.id },
      db,
    );
    const first = await persistGeneratedArtifact(
      {
        artifact: artifact(firstConversation.id, "art_user_same", 128),
        userId: user.id,
      },
      db,
    );
    const second = await persistGeneratedArtifact(
      {
        artifact: artifact(secondConversation.id, "art_user_same", 128),
        userId: user.id,
      },
      db,
    );

    expect(second.id).toBe(first.id);
    expect(getGeneratedDocumentStorageUsage({ userId: user.id }, db)).toBe(128);
  });
});
