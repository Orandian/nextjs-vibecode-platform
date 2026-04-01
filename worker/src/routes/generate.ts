/**
 * worker/src/routes/generate.ts
 *
 * POST /api/generate/:projectId
 *
 * Streams AI-generated code changes back to the client using SSE.
 * Each event is a JSON object:
 *   { type: "text",  content: "..." }          – raw AI text chunk
 *   { type: "file",  path: "...", content: "..." } – parsed file
 *   { type: "done",  version: N, changedFiles: [...], explanation: "..." }
 *   { type: "error", message: "..." }
 */

import { Hono } from "hono";
import { nanoid } from "nanoid";
import type { AppVariables, Env } from "../types";
import {
  getProject,
  getVersion,
  saveVersion,
  saveProject,
  appendChatMessage,
  getChatSession,
  deductCredit,
} from "../services/project";
import { streamFromModel } from "../ai/providers";
import {
  buildSystemPrompt,
  parseAIResponse,
  sanitizeFiles,
  mergeFiles,
} from "../ai/prompts";
import type { ChatMessage, ImageAttachment } from "../types/project";

const generateRoutes = new Hono<{
  Bindings: Env;
  Variables: AppVariables;
}>();

generateRoutes.post("/:projectId", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("projectId");

  // Verify project ownership
  const project = await getProject(c.env, projectId);
  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const body = await c.req.json<{
    prompt: string;
    model?: string;
    images?: ImageAttachment[];
  }>();

  if (!body.prompt?.trim()) {
    return c.json({ error: "Prompt is required", code: "VALIDATION" }, 400);
  }

  const modelKey = body.model ?? project.model;
  const isLocalModel = modelKey.startsWith("ollama-");
  const isFreeModel = isLocalModel || modelKey === "step-3.5-flash";

  // Skip credit check for free/local models
  if (!isFreeModel) {
    const { ok: hasCredits, credits } = await deductCredit(c.env, userId);
    if (!hasCredits) {
      return c.json(
        { error: "You have used all your credits for this period", code: "NO_CREDITS", credits },
        429,
      );
    }
  }

  // Get current files
  const currentVersion = await getVersion(c.env, projectId, project.currentVersion);
  const currentFiles = currentVersion?.files ?? [];

  // Get chat history for context — use fewer messages for local models to save context window
  const chatSession = await getChatSession(c.env, projectId);
  const historyLimit = isLocalModel ? 6 : 20;
  const recentMessages: ChatMessage[] = (chatSession?.messages ?? []).slice(-historyLimit);

  // Add the user's new message
  const userMessage: ChatMessage = {
    id: nanoid(),
    role: "user",
    content: body.prompt.trim(),
    timestamp: new Date().toISOString(),
    images: body.images,
  };

  // Save user message immediately
  await appendChatMessage(c.env, projectId, userMessage);

  // Build system prompt with current files (shorter prompt for local models)
  const systemPrompt = buildSystemPrompt(currentFiles, isLocalModel);

  // Prepare messages for AI (history + new user message)
  const messagesForAI: ChatMessage[] = [
    ...recentMessages,
    userMessage,
  ];

  // Stream response back to client using SSE
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`),
        );
      };

      let fullText = "";

      try {
        const aiStream = await streamFromModel(
          c.env,
          modelKey,
          systemPrompt,
          messagesForAI,
        );

        const reader = aiStream.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          fullText += chunk;
          send({ type: "text", content: chunk });
        }

        // Parse the complete response and sanitize (fix common small model mistakes)
        const { files: rawFiles, deletedPaths, explanation } =
          parseAIResponse(fullText);
        const changedFiles = sanitizeFiles(rawFiles);

        // Merge with current files
        const { merged, changedPaths } = mergeFiles(
          currentFiles,
          changedFiles,
          deletedPaths,
        );

        // If AI returned no files, skip saving a new version
        if (changedPaths.length === 0) {
          // Stream parsed files (none) and done event
          send({
            type: "done",
            version: project.currentVersion,
            changedFiles: [],
            explanation,
          });

          // Save assistant message to chat
          await appendChatMessage(c.env, projectId, {
            id: nanoid(),
            role: "assistant",
            content: explanation || fullText,
            timestamp: new Date().toISOString(),
            model: modelKey,
            changedFiles: [],
          });

          controller.close();
          return;
        }

        // Stream each parsed file
        for (const file of changedFiles) {
          send({ type: "file", path: file.path, content: file.content });
        }

        // Save new version to R2
        const newVersionNumber = project.currentVersion + 1;
        const now = new Date().toISOString();

        await saveVersion(c.env, projectId, {
          versionNumber: newVersionNumber,
          prompt: body.prompt.trim(),
          model: modelKey,
          files: merged,
          changedFiles: changedPaths,
          type: "ai",
          createdAt: now,
          fileCount: merged.length,
        });

        // Update project metadata
        project.currentVersion = newVersionNumber;
        project.updatedAt = now;
        if (body.model) project.model = body.model;
        await saveProject(c.env, project);

        // Save assistant message to chat (use full text so it persists on reload)
        const assistantContent = explanation || fullText || "Done!";
        await appendChatMessage(c.env, projectId, {
          id: nanoid(),
          role: "assistant",
          content: assistantContent,
          timestamp: now,
          versionNumber: newVersionNumber,
          model: modelKey,
          changedFiles: changedPaths,
        });

        send({
          type: "done",
          version: newVersionNumber,
          changedFiles: changedPaths,
          explanation: assistantContent,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Generation failed";
        send({ type: "error", message });

        // Always save the assistant message to KV — even on error —
        // so the chat history is complete when the user reloads.
        try {
          await appendChatMessage(c.env, projectId, {
            id: nanoid(),
            role: "assistant",
            content: fullText
              ? `Partial response before error:\n\n${fullText}\n\n---\nError: ${message}`
              : `Error: ${message}`,
            timestamp: new Date().toISOString(),
            model: modelKey,
            changedFiles: [],
          });
        } catch {
          // best-effort — don't crash the stream over a KV write failure
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": c.env.FRONTEND_URL || "*",
    },
  });
});

export default generateRoutes;
