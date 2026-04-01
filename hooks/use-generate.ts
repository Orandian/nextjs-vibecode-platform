"use client";

import { useState, useCallback, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { nanoid } from "nanoid";
import { WORKER_URL } from "@/lib/api-client";
import type { ProjectFile } from "@/types/project";
import type { ChatMessage, ImageAttachment } from "@/types/chat";

interface GenerateOptions {
  projectId: string;
  prompt: string;
  model: string;
  images?: ImageAttachment[];
  onText: (chunk: string) => void;
  onFile: (file: ProjectFile) => void;
  onDone: (result: {
    version: number;
    changedFiles: string[];
    explanation: string;
  }) => void;
  onError: (message: string) => void;
}

interface UseGenerateReturn {
  generate: (opts: GenerateOptions) => Promise<void>;
  isGenerating: boolean;
  abort: () => void;
}

export function useGenerate(): UseGenerateReturn {
  const { getToken } = useAuth();
  const [isGenerating, setIsGenerating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    setIsGenerating(false);
  }, []);

  const generate = useCallback(
    async ({
      projectId,
      prompt,
      model,
      images,
      onText,
      onFile,
      onDone,
      onError,
    }: GenerateOptions) => {
      setIsGenerating(true);
      abortRef.current = new AbortController();

      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated");

        const response = await fetch(
          `${WORKER_URL}/api/generate/${projectId}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ prompt, model, images }),
            signal: abortRef.current.signal,
          },
        );

        if (!response.ok) {
          const err = await response.json().catch(() => ({
            error: `Request failed: ${response.status}`,
          }));
          throw new Error(err.error ?? "Generation failed");
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (!data) continue;

            try {
              const event = JSON.parse(data) as {
                type: string;
                content?: string;
                path?: string;
                version?: number;
                changedFiles?: string[];
                explanation?: string;
                message?: string;
              };

              switch (event.type) {
                case "text":
                  if (event.content) onText(event.content);
                  break;
                case "file":
                  if (event.path && event.content !== undefined) {
                    onFile({ path: event.path, content: event.content });
                  }
                  break;
                case "done":
                  onDone({
                    version: event.version ?? 0,
                    changedFiles: event.changedFiles ?? [],
                    explanation: event.explanation ?? "",
                  });
                  break;
                case "error":
                  onError(event.message ?? "Unknown error");
                  break;
              }
            } catch {
              // skip malformed events
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        onError(err instanceof Error ? err.message : "Generation failed");
      } finally {
        setIsGenerating(false);
      }
    },
    [getToken],
  );

  return { generate, isGenerating, abort };
}

/** Generate a nanoid — re-exported so components don't need direct nanoid import */
export { nanoid };
