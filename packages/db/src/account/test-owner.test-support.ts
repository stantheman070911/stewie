import { randomUUID } from "node:crypto";
import { createRepos } from "../bots/bot-repository.js";
import type { PrismaClient } from "../database/client.js";
import { bootstrapUserSpace } from "./bootstrap-user.js";

/** A user with a personal space and one bot with its thread. Call it as the system. */
export async function createTestOwner(prisma: PrismaClient) {
  const id = randomUUID();
  const email = `owner-${id}@example.invalid`;
  const user = await prisma.user.create({ data: { id, name: "Test owner", email } });
  const { spaceId } = await bootstrapUserSpace(prisma, user);
  const bot = await createRepos(prisma).createBot(
    { userId: id, spaceId, email, isDeploymentOwner: false },
    { name: "Assistant", description: "", instructions: "", notifyOnFinish: true },
  );
  return { userId: id, spaceId, botId: bot.id, threadId: bot.threadId };
}
