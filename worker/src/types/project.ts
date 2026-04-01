/**
 * worker/src/types/project.ts
 *
 * TypeScript interfaces for projects, files, versions, and chat.
 * These mirror the types in the frontend's types/ directory.
 */

export interface Project {
  id: string;
  userId: string;
  name: string;
  model: string;
  currentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFile {
  path: string;
  content: string;
}

export interface Version {
  versionNumber: number;
  prompt: string;
  model: string;
  files: ProjectFile[];
  changedFiles: string[];
  type: "ai" | "manual" | "restore";
  createdAt: string;
  fileCount: number;
  restoredFrom?: number;
}

export interface VersionMeta {
  versionNumber: number;
  type: "ai" | "manual" | "restore";
  prompt: string;
  model: string;
  createdAt: string;
  fileCount: number;
  changedFiles: string[];
  restoredFrom?: number;
}

export interface ImageAttachment {
  base64: string;
  mediaType: string;
  name?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  versionNumber?: number;
  model?: string;
  changedFiles?: string[];
  images?: ImageAttachment[];
}

export interface ChatSession {
  projectId: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}
