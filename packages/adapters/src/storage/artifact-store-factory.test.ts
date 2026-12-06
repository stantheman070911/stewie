import type { PrismaClient } from "@stewie/db";
import { describe, expect, it } from "vitest";
import { createArtifactStore } from "./artifact-store-factory.js";

describe("deployment artifacts", () => {
  it("creates a local artifact store", () => {
    const db = {} as PrismaClient;
    expect(createArtifactStore("unused", db).describe().id).toBe("local-artifacts");
  });
});
