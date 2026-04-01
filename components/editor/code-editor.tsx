"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Save, FileCode2, X } from "lucide-react";
import type { ProjectFile } from "@/types/project";

// Monaco editor — loaded client-side only
const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-[#1e1e1e]">
      <span className="text-muted-foreground text-sm">Loading editor…</span>
    </div>
  ),
});

function getLanguage(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescriptreact",
    js: "javascript",
    jsx: "javascriptreact",
    css: "css",
    html: "html",
    json: "json",
    md: "markdown",
    svg: "xml",
    yaml: "yaml",
    yml: "yaml",
  };
  return map[ext] ?? "plaintext";
}

interface CodeEditorProps {
  files: ProjectFile[];
  onSave: (path: string, content: string) => void;
}

export const CodeEditor = ({ files, onSave }: CodeEditorProps) => {
  const [openTabs, setOpenTabs] = useState<string[]>(() =>
    files.length > 0 ? [files[0].path] : [],
  );
  const [activeTab, setActiveTab] = useState<string | null>(
    files.length > 0 ? files[0].path : null,
  );
  const [localEdits, setLocalEdits] = useState<Record<string, string>>({});
  const editorRef = useRef<unknown>(null);

  // Update open tabs when files change (new file added by AI)
  // We intentionally don't auto-open changed files to avoid tab explosion

  const openFile = (path: string) => {
    if (!openTabs.includes(path)) {
      setOpenTabs((prev) => [...prev, path]);
    }
    setActiveTab(path);
  };

  const closeTab = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newTabs = openTabs.filter((t) => t !== path);
    setOpenTabs(newTabs);
    if (activeTab === path) {
      setActiveTab(newTabs[newTabs.length - 1] ?? null);
    }
    // Remove any local edits for this tab
    setLocalEdits((prev) => {
      const next = { ...prev };
      delete next[path];
      return next;
    });
  };

  const handleEditorChange = (value: string | undefined) => {
    if (activeTab && value !== undefined) {
      setLocalEdits((prev) => ({ ...prev, [activeTab]: value }));
    }
  };

  const handleSave = () => {
    if (!activeTab) return;
    const content = localEdits[activeTab];
    if (content !== undefined) {
      onSave(activeTab, content);
      setLocalEdits((prev) => {
        const next = { ...prev };
        delete next[activeTab];
        return next;
      });
    }
  };

  const activeFile = files.find((f) => f.path === activeTab);
  const editorValue =
    activeTab && localEdits[activeTab] !== undefined
      ? localEdits[activeTab]
      : activeFile?.content ?? "";

  const hasUnsavedChanges =
    activeTab !== null &&
    localEdits[activeTab] !== undefined &&
    localEdits[activeTab] !== activeFile?.content;

  const sortedFiles = [...files].sort((a, b) => a.path.localeCompare(b.path));

  return (
    <div className="flex h-full overflow-hidden">
      {/* File sidebar */}
      <div className="w-44 border-r border-border/40 bg-card/30 flex-shrink-0 flex flex-col overflow-hidden">
        <div className="px-3 py-2 text-xs text-muted-foreground font-medium uppercase tracking-wider shrink-0">
          Files
        </div>
        <ScrollArea className="flex-1 min-h-0">
          <div className="space-y-0.5 px-1 pb-2">
            {sortedFiles.map((file) => (
              <button
                key={file.path}
                onClick={() => openFile(file.path)}
                className={`w-full text-left flex items-center gap-1.5 px-2 py-1.5 rounded text-xs transition-colors truncate ${
                  activeTab === file.path
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                <FileCode2 className="h-3 w-3 shrink-0 opacity-60" />
                <span className="truncate">{file.path.split("/").pop()}</span>
              </button>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Editor pane */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Tabs */}
        {openTabs.length > 0 && (
          <div className="flex items-center border-b border-border/40 bg-card/20 overflow-x-auto">
            {openTabs.map((tab) => (
              <div
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer border-r border-border/30 shrink-0 ${
                  activeTab === tab
                    ? "bg-background text-foreground border-b border-b-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                }`}
              >
                <span className="truncate max-w-[120px]">
                  {tab.split("/").pop()}
                </span>
                {localEdits[tab] !== undefined && localEdits[tab] !== files.find((f) => f.path === tab)?.content && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                )}
                <button
                  onClick={(e) => closeTab(tab, e)}
                  className="opacity-0 hover:opacity-100 transition-opacity ml-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Save bar */}
        {hasUnsavedChanges && (
          <div className="flex items-center justify-between px-3 py-1.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-400">
            <span>Unsaved changes</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleSave}
              className="h-6 text-xs gap-1 text-amber-400 hover:text-amber-300 hover:bg-amber-500/10"
            >
              <Save className="h-3 w-3" />
              Save
            </Button>
          </div>
        )}

        {/* Monaco */}
        {activeTab && activeFile ? (
          <div className="flex-1 min-h-0 overflow-hidden">
            <MonacoEditor
              height="100%"
              language={getLanguage(activeTab)}
              value={editorValue}
              onChange={handleEditorChange}
              onMount={(editor) => {
                editorRef.current = editor;
              }}
              options={{
                fontSize: 13,
                fontFamily: "'Geist Mono', 'JetBrains Mono', Menlo, monospace",
                fontLigatures: true,
                lineNumbers: "on",
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: "on",
                tabSize: 2,
                renderLineHighlight: "gutter",
                padding: { top: 12 },
                smoothScrolling: true,
              }}
              theme="vs-dark"
            />
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex items-center justify-center text-muted-foreground text-sm">
            <div className="text-center">
              <FileCode2 className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>Select a file to edit</p>
            </div>
          </div>
        )}

        {/* Status bar */}
        {activeTab && activeFile && (
          <div className="flex items-center justify-between px-3 py-1 border-t border-border/30 bg-card/20 text-xs text-muted-foreground">
            <span>{activeFile.path}</span>
            <Badge variant="outline" className="text-xs py-0 h-4">
              {getLanguage(activeTab)}
            </Badge>
          </div>
        )}
      </div>
    </div>
  );
};
