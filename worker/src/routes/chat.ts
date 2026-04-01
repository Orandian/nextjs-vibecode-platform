/**
 * worker/src/routes/chat.ts
 *
 * GET  /api/chat/:projectId  — fetch chat history
 * DELETE /api/chat/:projectId — clear chat history
 */

import { Hono } from "hono";
import type { AppVariables, Env } from "../types";
import { getProject } from "../services/project";
import { getChatSession, saveChatSession } from "../services/project";

const chatRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

chatRoutes.get("/:projectId", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("projectId");

  const project = await getProject(c.env, projectId);
  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const session = await getChatSession(c.env, projectId);
  return c.json({ messages: session?.messages ?? [] });
});

chatRoutes.delete("/:projectId", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("projectId");

  const project = await getProject(c.env, projectId);
  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const now = new Date().toISOString();
  await saveChatSession(c.env, {
    projectId,
    messages: [],
    createdAt: now,
    updatedAt: now,
  });

  return c.json({ success: true });
});

export default chatRoutes;
