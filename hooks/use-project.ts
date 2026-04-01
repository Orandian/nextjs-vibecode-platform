"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/nextjs";
import { createApiClient } from "@/lib/api-client";
import type { Project, ProjectFile, VersionMeta } from "@/types/project";
import type { ChatMessage } from "@/types/chat";

interface UseProjectReturn {
  project: Project | null;
  files: ProjectFile[];
  versions: VersionMeta[];
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  updateFiles: (files: ProjectFile[]) => void;
  addMessage: (message: ChatMessage) => void;
  updateLastMessage: (updater: (prev: ChatMessage) => ChatMessage) => void;
  setVersions: React.Dispatch<React.SetStateAction<VersionMeta[]>>;
  updateProject: (updated: Project) => void;
}

export function useProject(projectId: string): UseProjectReturn {
  const { getToken } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [versions, setVersions] = useState<VersionMeta[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const api = createApiClient(() => getToken());

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [proj, versionMetas, chat] = await Promise.all([
        api.projects.get(projectId),
        api.projects.listVersions(projectId),
        api.chat.getHistory(projectId),
      ]);

      setProject(proj);
      setVersions(versionMetas);
      setMessages(chat);

      // Load current version's files
      if (proj.currentVersion >= 0) {
        const version = await api.projects.getVersion(projectId, proj.currentVersion);
        setFiles(version.files);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load project");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const updateFiles = useCallback((newFiles: ProjectFile[]) => {
    setFiles(newFiles);
  }, []);

  const addMessage = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const updateLastMessage = useCallback(
    (updater: (prev: ChatMessage) => ChatMessage) => {
      setMessages((prev) => {
        if (prev.length === 0) return prev;
        const last = prev[prev.length - 1];
        return [...prev.slice(0, -1), updater(last)];
      });
    },
    [],
  );

  const updateProject = useCallback((updated: Project) => {
    setProject(updated);
  }, []);

  return {
    project,
    files,
    versions,
    messages,
    loading,
    error,
    refetch: fetchData,
    updateFiles,
    addMessage,
    updateLastMessage,
    setVersions,
    updateProject,
  };
}
