/**
 * lib/api-client.ts
 *
 * Typed HTTP client for the Cloudflare Worker API.
 * All calls are authenticated with a Clerk JWT.
 */

import type { Project, ProjectFile, Version, VersionMeta } from "@/types/project";
import type { ChatMessage } from "@/types/chat";

export const WORKER_URL =
  process.env.NEXT_PUBLIC_WORKER_URL || "http://localhost:8787";

export interface ApiError {
  error: string;
  code: string;
}

type GetTokenFunction = () => Promise<string | null>;

async function authenticatedFetch<T>(
  getToken: GetTokenFunction,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getToken();
  if (!token) throw new Error("No authentication token available");

  const response = await fetch(`${WORKER_URL}/${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: "Unknown error", code: "UNKNOWN" })) as {
      error: string;
      code: string;
      retryAfter?: number;
    };

    if (response.status === 429) {
      const retryAfter = error.retryAfter ?? 60;
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("rate-limit", { detail: { retryAfter } }),
        );
      }
    }

    throw new Error(error.error || `API error: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function createApiClient(getToken: GetTokenFunction) {
  const fetch_ = <T>(path: string, opts?: RequestInit) =>
    authenticatedFetch<T>(getToken, path, opts);

  return {
    projects: {
      list: () =>
        fetch_<{ projects: Project[] }>("api/projects"),

      get: (id: string) =>
        fetch_<Project>(`api/projects/${id}`),

      create: (name: string, model: string) =>
        fetch_<Project>("api/projects", {
          method: "POST",
          body: JSON.stringify({ name, model }),
        }),

      update: (id: string, name: string) =>
        fetch_<Project>(`api/projects/${id}`, {
          method: "PUT",
          body: JSON.stringify({ name }),
        }),

      delete: (id: string) =>
        fetch_<{ success: boolean }>(`api/projects/${id}`, {
          method: "DELETE",
        }),

      listVersions: (projectId: string) =>
        fetch_<VersionMeta[]>(`api/projects/${projectId}/versions`).then(
          (r) => (Array.isArray(r) ? r : (r as { versions: VersionMeta[] }).versions ?? []),
        ),

      getVersion: (projectId: string, versionNumber: number) =>
        fetch_<Version>(`api/projects/${projectId}/versions/${versionNumber}`),

      restore: (projectId: string, versionNumber: number) =>
        fetch_<{ project: Project; version: Version }>(
          `api/projects/${projectId}/restore/${versionNumber}`,
          { method: "POST" },
        ),
    },

    chat: {
      getHistory: (projectId: string) =>
        fetch_<ChatMessage[]>(`api/chat/${projectId}`).then(
          (r) => (Array.isArray(r) ? r : (r as { messages: ChatMessage[] }).messages ?? []),
        ),

      clear: (projectId: string) =>
        fetch_<{ success: boolean }>(`api/chat/${projectId}`, {
          method: "DELETE",
        }),
    },

    credits: {
      get: () =>
        fetch_<{
          used: number;
          total: number;
          plan: "free" | "pro";
          periodEnd: string;
        }>("api/credits"),
    },
  };
}
