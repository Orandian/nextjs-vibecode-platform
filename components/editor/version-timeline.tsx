"use client";

import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GitBranch, RotateCcw, Bot, Pencil, GitCompare, Loader2 } from "lucide-react";
import { DiffViewer } from "@/components/editor/diff-viewer";
import type { VersionMeta } from "@/types/project";
import type { ProjectFile } from "@/types/project";

interface VersionTimelineProps {
  versions: VersionMeta[];
  currentVersion: number;
  currentFiles: ProjectFile[];
  onRestore: (versionNumber: number) => void;
  onFetchVersion: (versionNumber: number) => Promise<ProjectFile[]>;
  isRestoring?: boolean;
}

const TYPE_ICON = {
  ai: <Bot className="h-3 w-3" />,
  manual: <Pencil className="h-3 w-3" />,
  restore: <RotateCcw className="h-3 w-3" />,
};

export const VersionTimeline = ({
  versions,
  currentVersion,
  currentFiles,
  onRestore,
  onFetchVersion,
  isRestoring = false,
}: VersionTimelineProps) => {
  const [diffState, setDiffState] = useState<{
    versionNumber: number;
    files: ProjectFile[] | null;
    loading: boolean;
  } | null>(null);

  const openDiff = async (versionNumber: number) => {
    setDiffState({ versionNumber, files: null, loading: true });
    try {
      const files = await onFetchVersion(versionNumber);
      setDiffState({ versionNumber, files, loading: false });
    } catch {
      setDiffState(null);
    }
  };

  const closeDiff = () => setDiffState(null);

  // Show diff overlay if active
  if (diffState) {
    if (diffState.loading || !diffState.files) {
      return (
        <div className="flex flex-col h-full items-center justify-center gap-2 text-muted-foreground text-xs">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading diff…
        </div>
      );
    }
    return (
      <DiffViewer
        versionNumber={diffState.versionNumber}
        beforeFiles={diffState.files}
        afterFiles={currentFiles}
        onClose={closeDiff}
      />
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2 border-b border-border/40 flex items-center gap-2 text-xs text-muted-foreground shrink-0">
        <GitBranch className="h-3.5 w-3.5" />
        <span className="font-medium">Version history</span>
        <Badge variant="secondary" className="ml-auto text-xs py-0 h-4">
          {versions.length}
        </Badge>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="space-y-1 p-2">
          {versions.map((v) => (
            <div
              key={v.versionNumber}
              className={`group rounded-lg border p-2.5 text-xs transition-all ${
                v.versionNumber === currentVersion
                  ? "border-primary/40 bg-primary/5"
                  : "border-border/30 hover:border-border/60 hover:bg-muted/30"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  {TYPE_ICON[v.type]}
                  <span className="font-mono font-medium text-foreground">
                    v{v.versionNumber}
                  </span>
                  {v.versionNumber === currentVersion && (
                    <Badge variant="default" className="text-[10px] py-0 h-3.5 px-1">
                      current
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {/* Diff button — always available except current already shows latest */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-5 text-[10px] px-1.5 gap-1"
                    onClick={() => openDiff(v.versionNumber)}
                    title="Compare with current"
                  >
                    <GitCompare className="h-2.5 w-2.5" />
                    Diff
                  </Button>

                  {v.versionNumber !== currentVersion && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-5 text-[10px] px-1.5 gap-1"
                      onClick={() => onRestore(v.versionNumber)}
                      disabled={isRestoring}
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Restore
                    </Button>
                  )}
                </div>
              </div>

              {v.prompt && (
                <p className="text-muted-foreground line-clamp-2 leading-relaxed mb-1">
                  {v.prompt}
                </p>
              )}

              <div className="flex items-center gap-2 text-muted-foreground/70 text-[10px]">
                <span>
                  {formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}
                </span>
                <span>·</span>
                <span>
                  {v.fileCount} file{v.fileCount !== 1 ? "s" : ""}
                </span>
                {v.changedFiles.length > 0 && (
                  <>
                    <span>·</span>
                    <span>{v.changedFiles.length} changed</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
};
