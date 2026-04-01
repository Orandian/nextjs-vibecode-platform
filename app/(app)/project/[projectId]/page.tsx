"use client";

import { use, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { toast } from "sonner";
import { nanoid } from "nanoid";
import {
  Zap,
  ChevronLeft,
  Code2,
  Eye,
  History,
  MoreHorizontal,
  RefreshCw,
  Loader2,
  GitBranch,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatPanel } from "@/components/editor/chat-panel";
import { CodeEditor } from "@/components/editor/code-editor";
import { PreviewPanel } from "@/components/editor/preview-panel";
import { VersionTimeline } from "@/components/editor/version-timeline";
import { useProject } from "@/hooks/use-project";
import { useGenerate } from "@/hooks/use-generate";
import { createApiClient } from "@/lib/api-client";
import { downloadZip } from "@/lib/zip";
import type { ProjectFile } from "@/types/project";
import type { ChatMessage, ImageAttachment } from "@/types/chat";

type RightPanelTab = "preview" | "code" | "history";

export default function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const { getToken } = useAuth();
  const api = createApiClient(() => getToken());

  const {
    project,
    files,
    versions,
    messages,
    loading,
    error,
    updateFiles,
    addMessage,
    updateLastMessage,
    setVersions,
    updateProject,
  } = useProject(projectId);

  const { generate, isGenerating, abort } = useGenerate();

  const [model, setModel] = useState("claude-sonnet-4-5");
  const [rightTab, setRightTab] = useState<RightPanelTab>("preview");
  const [streamingText, setStreamingText] = useState("");
  const [isRestoring, setIsRestoring] = useState(false);

  // Sync model from project
  useEffect(() => {
    if (project) setModel(project.model);
  }, [project]);

  // Check for initial prompt from landing / dashboard
  useEffect(() => {
    const key = `prompt-${projectId}`;
    const prompt = sessionStorage.getItem(key);
    if (prompt) {
      sessionStorage.removeItem(key);
      // Small delay to ensure project has loaded
      setTimeout(() => {
        handleSend(prompt);
      }, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const handleSend = useCallback(
    async (prompt: string, images?: ImageAttachment[]) => {
      if (!project || isGenerating) return;

      const userMsg: ChatMessage = {
        id: nanoid(),
        role: "user",
        content: prompt,
        timestamp: new Date().toISOString(),
        images,
      };
      addMessage(userMsg);

      // Add placeholder assistant message
      const assistantMsg: ChatMessage = {
        id: nanoid(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
        model,
      };
      addMessage(assistantMsg);
      setStreamingText("");

      const pendingFiles: ProjectFile[] = [];
      let rawText = "";

      await generate({
        projectId,
        prompt,
        model,
        images,
        onText: (chunk) => {
          rawText += chunk;
          setStreamingText(rawText);
          // Strip <file>...</file> and <delete.../> blocks so chat only shows explanation
          const cleaned = rawText
            .replace(/<file\s+path="[^"]*">[\s\S]*?<\/file>/g, "")
            .replace(/<file\s+path="[^"]*">[\s\S]*/g, "") // partial opening tag mid-stream
            .replace(/<delete\s+path="[^"]*"\s*\/?>/g, "")
            .trim();
          updateLastMessage((prev) => ({
            ...prev,
            content: cleaned || "Generating code…",
          }));
        },
        onFile: (file) => {
          pendingFiles.push(file);
          // Merge into current files optimistically
          updateFiles(
            files.map((f) => (f.path === file.path ? file : f)).concat(
              pendingFiles.filter((pf) => !files.some((f) => f.path === pf.path)),
            ),
          );
        },
        onDone: ({ version, changedFiles, explanation }) => {
          setStreamingText("");
          updateLastMessage((prev) => ({
            ...prev,
            content: explanation || prev.content || "Done!",
            versionNumber: version,
            changedFiles,
          }));

          // Update project version
          updateProject({ ...project, currentVersion: version, model });

          // Add new version to timeline
          if (version > project.currentVersion) {
            setVersions((prev) => [
              {
                versionNumber: version,
                type: "ai",
                prompt,
                model,
                createdAt: new Date().toISOString(),
                fileCount: files.length + pendingFiles.filter(
                  (pf) => !files.some((f) => f.path === pf.path),
                ).length,
                changedFiles,
              },
              ...prev,
            ]);
          }

          toast.success(`Version ${version} generated`);
        },
        onError: (message) => {
          setStreamingText("");
          updateLastMessage((prev) => ({
            ...prev,
            content: `Error: ${message}`,
          }));
          toast.error(message);
        },
      });
    },
    [
      project,
      isGenerating,
      model,
      projectId,
      files,
      generate,
      addMessage,
      updateLastMessage,
      updateFiles,
      updateProject,
      setVersions,
    ],
  );

  const handleExport = useCallback(() => {
    if (!project || files.length === 0) return;
    const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    downloadZip(`${slug}-v${project.currentVersion}.zip`,
      files.map((f) => ({ name: f.path.replace(/^\//, ""), data: f.content })),
    );
    toast.success("Download started");
  }, [project, files]);

  const handleManualSave = useCallback(
    async (path: string, content: string) => {
      if (!project) return;
      const updated = files.map((f) => (f.path === path ? { ...f, content } : f));
      updateFiles(updated);
      toast.success(`${path} saved`);
    },
    [project, files, updateFiles],
  );

  const handleRestore = useCallback(
    async (versionNumber: number) => {
      if (!project) return;
      setIsRestoring(true);
      try {
        const { project: updatedProject, version } = await api.projects.restore(
          projectId,
          versionNumber,
        );
        updateProject(updatedProject);
        updateFiles(version.files);
        setVersions((prev) => [
          {
            versionNumber: version.versionNumber,
            type: "restore",
            prompt: version.prompt,
            model: "",
            createdAt: version.createdAt,
            fileCount: version.fileCount,
            changedFiles: version.changedFiles,
            restoredFrom: versionNumber,
          },
          ...prev,
        ]);
        toast.success(`Restored to version ${versionNumber}`);
      } catch {
        toast.error("Failed to restore version");
      } finally {
        setIsRestoring(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, projectId, updateProject, updateFiles, setVersions],
  );

  if (loading) {
    return (
      <div className="flex flex-col h-screen bg-background">
        <div className="h-14 border-b border-border/40 flex items-center px-4 gap-4">
          <Skeleton className="h-6 w-6 rounded" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center space-y-3">
          <p className="text-muted-foreground">{error ?? "Project not found"}</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">← Back to dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Header */}
      <header className="h-14 border-b border-border/40 flex items-center gap-3 px-4 bg-background/90 backdrop-blur-sm shrink-0">
        <Button asChild variant="ghost" size="icon" className="h-8 w-8">
          <Link href="/dashboard">
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </Button>

        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
          <Zap className="h-3.5 w-3.5 text-primary-foreground" fill="currentColor" />
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <h1 className="font-semibold text-sm truncate">{project.name}</h1>
          <Badge
            variant="outline"
            className="text-xs gap-1 text-muted-foreground shrink-0"
          >
            <GitBranch className="h-3 w-3" />
            v{project.currentVersion}
          </Badge>
        </div>

        {/* Right panel tabs */}
        <div className="ml-auto flex items-center gap-1 bg-muted/50 rounded-lg p-1">
          <Button
            variant={rightTab === "preview" ? "default" : "ghost"}
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => setRightTab("preview")}
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </Button>
          <Button
            variant={rightTab === "code" ? "default" : "ghost"}
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => setRightTab("code")}
          >
            <Code2 className="h-3.5 w-3.5" />
            Code
          </Button>
          <Button
            variant={rightTab === "history" ? "default" : "ghost"}
            size="sm"
            className="h-7 gap-1.5 text-xs"
            onClick={() => setRightTab("history")}
          >
            <History className="h-3.5 w-3.5" />
            History
          </Button>
        </div>

        {/* Actions */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={handleExport}
              className="gap-2"
              disabled={files.length === 0}
            >
              <Download className="h-4 w-4" />
              Export as ZIP
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => window.location.reload()}
              className="gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Main editor layout — resizable split panes */}
      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal">
          {/* Left: Chat panel */}
          <ResizablePanel defaultSize={28} minSize={20} maxSize={45}>
            <ChatPanel
              messages={messages}
              isGenerating={isGenerating}
              model={model}
              onModelChange={setModel}
              onSend={handleSend}
              onAbort={abort}
            />
          </ResizablePanel>

          <ResizableHandle withHandle />

          {/* Right: Preview / Code / History */}
          <ResizablePanel defaultSize={72} minSize={40}>
            <div className="h-full">
              {rightTab === "preview" && (
                <PreviewPanel files={files} isGenerating={isGenerating} />
              )}
              {rightTab === "code" && (
                <CodeEditor files={files} onSave={handleManualSave} />
              )}
              {rightTab === "history" && (
                <VersionTimeline
                  versions={versions}
                  currentVersion={project.currentVersion}
                  currentFiles={files}
                  onRestore={handleRestore}
                  onFetchVersion={async (versionNumber) => {
                    const v = await api.projects.getVersion(projectId, versionNumber);
                    return v.files;
                  }}
                  isRestoring={isRestoring}
                />
              )}
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
