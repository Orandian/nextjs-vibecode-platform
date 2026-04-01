/**
 * worker/src/services/project.ts
 *
 * KV + R2 operations for projects, versions, chat history, and credits.
 * All data access goes through this service layer to keep route handlers thin.
 */

import type { Env } from "../types";
import type {
  Project,
  ProjectFile,
  Version,
  VersionMeta,
  ChatMessage,
  ChatSession,
} from "../types/project";

// ─── Projects ────────────────────────────────────────────────────────────────

export async function getProject(
  env: Env,
  projectId: string,
): Promise<Project | null> {
  return env.METADATA.get<Project>(`project:${projectId}`, "json");
}

export async function saveProject(env: Env, project: Project): Promise<void> {
  await env.METADATA.put(`project:${project.id}`, JSON.stringify(project));
}

export async function deleteProject(
  env: Env,
  projectId: string,
  userId: string,
): Promise<void> {
  await env.METADATA.delete(`project:${projectId}`);

  // Remove from user's project list
  const ids =
    (await env.METADATA.get<string[]>(`user-projects:${userId}`, "json")) ??
    [];
  const updated = ids.filter((id) => id !== projectId);
  await env.METADATA.put(
    `user-projects:${userId}`,
    JSON.stringify(updated),
  );
}

export async function addProjectToUser(
  env: Env,
  userId: string,
  projectId: string,
): Promise<void> {
  const ids =
    (await env.METADATA.get<string[]>(`user-projects:${userId}`, "json")) ??
    [];
  if (!ids.includes(projectId)) {
    ids.push(projectId);
    await env.METADATA.put(`user-projects:${userId}`, JSON.stringify(ids));
  }
}

// ─── Versions ────────────────────────────────────────────────────────────────

export async function getVersion(
  env: Env,
  projectId: string,
  versionNumber: number,
): Promise<Version | null> {
  const obj = await env.FILES.get(`${projectId}/v${versionNumber}/files.json`);
  if (!obj) return null;
  return obj.json<Version>();
}

export async function saveVersion(
  env: Env,
  projectId: string,
  version: Version,
): Promise<void> {
  await env.FILES.put(
    `${projectId}/v${version.versionNumber}/files.json`,
    JSON.stringify(version),
    { httpMetadata: { contentType: "application/json" } },
  );

  // Update version metadata list
  const metas = await getVersionMetas(env, projectId);
  const { files: _files, ...meta } = version; // strip files for lightweight meta
  const updated = [...metas.filter((m) => m.versionNumber !== version.versionNumber), meta as VersionMeta];
  updated.sort((a, b) => a.versionNumber - b.versionNumber);
  await env.METADATA.put(
    `version-metas:${projectId}`,
    JSON.stringify(updated),
  );
}

export async function getVersionMetas(
  env: Env,
  projectId: string,
): Promise<VersionMeta[]> {
  return (
    (await env.METADATA.get<VersionMeta[]>(
      `version-metas:${projectId}`,
      "json",
    )) ?? []
  );
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

export async function getChatSession(
  env: Env,
  projectId: string,
): Promise<ChatSession | null> {
  return env.METADATA.get<ChatSession>(`chat:${projectId}`, "json");
}

export async function saveChatSession(
  env: Env,
  session: ChatSession,
): Promise<void> {
  await env.METADATA.put(
    `chat:${session.projectId}`,
    JSON.stringify(session),
  );
}

export async function appendChatMessage(
  env: Env,
  projectId: string,
  message: ChatMessage,
): Promise<void> {
  const session = (await getChatSession(env, projectId)) ?? {
    projectId,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  session.messages.push(message);
  session.updatedAt = new Date().toISOString();
  await saveChatSession(env, session);
}

// ─── Credits ─────────────────────────────────────────────────────────────────

export interface Credits {
  used: number;
  total: number;
  plan: "free" | "pro";
  periodEnd: string;
}

export async function getCredits(
  env: Env,
  userId: string,
): Promise<Credits> {
  return (
    (await env.METADATA.get<Credits>(`credits:${userId}`, "json")) ?? {
      used: 0,
      total: 50,
      plan: "free",
      periodEnd: getNextMonthISO(),
    }
  );
}

export async function deductCredit(
  env: Env,
  userId: string,
): Promise<{ ok: boolean; credits: Credits }> {
  const credits = await getCredits(env, userId);

  if (credits.used >= credits.total) {
    return { ok: false, credits };
  }

  credits.used += 1;
  await env.METADATA.put(`credits:${userId}`, JSON.stringify(credits));
  return { ok: true, credits };
}

function getNextMonthISO(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
