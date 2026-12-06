import type { ArtifactStore } from "@stewie/adapter-kit";
import type { PrismaClient } from "@stewie/db";
import { contentEncryptionOf } from "@stewie/db";
import { LocalArtifactStore } from "./artifacts.js";

export function createArtifactStore(dataDir: string, prisma: PrismaClient): ArtifactStore {
  return new LocalArtifactStore(dataDir, contentEncryptionOf(prisma)?.ring);
}
