/**
 * worker/src/routes/project.ts
 *
 * Full CRUD for projects: list, create, get, update (rename), delete.
 * All routes are protected by authMiddleware (userId is available via context).
 */

import { Hono } from "hono";
import { nanoid } from "nanoid";
import type { AppVariables, Env } from "../types";
import type { Project } from "../types/project";
import { DEFAULT_FILES } from "../ai/prompts";
import {
  getProject,
  saveProject,
  deleteProject,
  addProjectToUser,
  getVersion,
  saveVersion,
  getVersionMetas,
} from "../services/project";

const projectRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// GET /api/projects — list all projects for the current user
projectRoutes.get("/", async (c) => {
  const userId = c.get("userId");
  const projectIds =
    (await c.env.METADATA.get<string[]>(`user-projects:${userId}`, "json")) ??
    [];

  if (projectIds.length === 0) return c.json({ projects: [] });

  const projects = (
    await Promise.all(projectIds.map((id) => getProject(c.env, id)))
  )
    .filter(Boolean)
    .sort(
      (a, b) =>
        new Date(b!.updatedAt).getTime() - new Date(a!.updatedAt).getTime(),
    );

  return c.json({ projects });
});

// POST /api/projects — create a new project
projectRoutes.post("/", async (c) => {
  const userId = c.get("userId");
  const body = await c.req.json<{ name: string; model: string }>();

  if (!body.name?.trim()) {
    return c.json({ error: "Project name is required", code: "VALIDATION" }, 400);
  }

  const projectId = nanoid(12);
  const now = new Date().toISOString();

  const project: Project = {
    id: projectId,
    userId,
    name: body.name.trim(),
    model: body.model || "claude-sonnet-4-5",
    currentVersion: 0,
    createdAt: now,
    updatedAt: now,
  };

  // Save initial version with default files
  await saveVersion(c.env, projectId, {
    versionNumber: 0,
    prompt: "",
    model: "",
    files: DEFAULT_FILES,
    changedFiles: DEFAULT_FILES.map((f) => f.path),
    type: "manual",
    createdAt: now,
    fileCount: DEFAULT_FILES.length,
  });

  await saveProject(c.env, project);
  await addProjectToUser(c.env, userId, projectId);

  return c.json(project, 201);
});

// GET /api/projects/:id — get a single project
projectRoutes.get("/:id", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("id");
  const project = await getProject(c.env, projectId);

  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  return c.json(project);
});

// PUT /api/projects/:id — rename a project
projectRoutes.put("/:id", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("id");
  const project = await getProject(c.env, projectId);

  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const body = await c.req.json<{ name: string }>();
  if (!body.name?.trim()) return c.json({ error: "Name required", code: "VALIDATION" }, 400);

  project.name = body.name.trim();
  project.updatedAt = new Date().toISOString();
  await saveProject(c.env, project);

  return c.json(project);
});

// DELETE /api/projects/:id — delete a project
projectRoutes.delete("/:id", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("id");
  const project = await getProject(c.env, projectId);

  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  await deleteProject(c.env, projectId, userId);

  return c.json({ success: true });
});

// GET /api/projects/:id/versions — list version metadata
projectRoutes.get("/:id/versions", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("id");
  const project = await getProject(c.env, projectId);

  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const metas = await getVersionMetas(c.env, projectId);
  return c.json({ versions: metas.reverse() }); // newest first
});

// GET /api/projects/:id/versions/:versionNumber — get a specific version's files
projectRoutes.get("/:id/versions/:versionNumber", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("id");
  const project = await getProject(c.env, projectId);

  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const versionNumber = parseInt(c.req.param("versionNumber"), 10);
  const version = await getVersion(c.env, projectId, versionNumber);

  if (!version) return c.json({ error: "Version not found", code: "NOT_FOUND" }, 404);

  return c.json(version);
});

// POST /api/projects/:id/restore/:versionNumber — restore to a previous version
projectRoutes.post("/:id/restore/:versionNumber", async (c) => {
  const userId = c.get("userId");
  const projectId = c.req.param("id");
  const project = await getProject(c.env, projectId);

  if (!project) return c.json({ error: "Project not found", code: "NOT_FOUND" }, 404);
  if (project.userId !== userId) return c.json({ error: "Forbidden", code: "FORBIDDEN" }, 403);

  const targetVersionNumber = parseInt(c.req.param("versionNumber"), 10);
  const targetVersion = await getVersion(c.env, projectId, targetVersionNumber);

  if (!targetVersion) return c.json({ error: "Version not found", code: "NOT_FOUND" }, 404);

  const newVersionNumber = project.currentVersion + 1;
  const now = new Date().toISOString();

  const newVersion = {
    versionNumber: newVersionNumber,
    prompt: `Restored from version ${targetVersionNumber}`,
    model: "",
    files: targetVersion.files,
    changedFiles: targetVersion.files.map((f) => f.path),
    type: "restore" as const,
    createdAt: now,
    fileCount: targetVersion.files.length,
    restoredFrom: targetVersionNumber,
  };

  await saveVersion(c.env, projectId, newVersion);

  project.currentVersion = newVersionNumber;
  project.updatedAt = now;
  await saveProject(c.env, project);

  return c.json({ project, version: newVersion });
});

export default projectRoutes;
