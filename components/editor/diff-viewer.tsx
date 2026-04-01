"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { X, FileCode2 } from "lucide-react";
import type { ProjectFile } from "@/types/project";

// ─── Minimal line-level diff ──────────────────────────────────────────────────

type DiffLine =
  | { kind: "equal"; text: string }
  | { kind: "add"; text: string }
  | { kind: "remove"; text: string };

function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");

  // Classic LCS-based diff (patience-ish via Wagner-Fischer on lines)
  const m = a.length;
  const n = b.length;

  // Build LCS table
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(n + 1).fill(0),
  );
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  // Traceback
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m || j < n) {
    if (i < m && j < n && a[i] === b[j]) {
      result.push({ kind: "equal", text: a[i] });
      i++;
      j++;
    } else if (j < n && (i >= m || dp[i][j + 1] >= dp[i + 1][j])) {
      result.push({ kind: "add", text: b[j] });
      j++;
    } else {
      result.push({ kind: "remove", text: a[i] });
      i++;
    }
  }
  return result;
}

// ─── Component ────────────────────────────────────────────────────────────────

interface FileDiff {
  path: string;
  before: string;
  after: string;
  isNew: boolean;
  isDeleted: boolean;
}

function buildFileDiffs(
  beforeFiles: ProjectFile[],
  afterFiles: ProjectFile[],
): FileDiff[] {
  const beforeMap = new Map(beforeFiles.map((f) => [f.path, f.content]));
  const afterMap = new Map(afterFiles.map((f) => [f.path, f.content]));

  const paths = new Set([...beforeMap.keys(), ...afterMap.keys()]);
  const diffs: FileDiff[] = [];

  for (const path of paths) {
    const before = beforeMap.get(path) ?? "";
    const after = afterMap.get(path) ?? "";
    if (before === after) continue; // unchanged
    diffs.push({
      path,
      before,
      after,
      isNew: !beforeMap.has(path),
      isDeleted: !afterMap.has(path),
    });
  }

  diffs.sort((a, b) => a.path.localeCompare(b.path));
  return diffs;
}

interface DiffViewerProps {
  versionNumber: number;
  beforeFiles: ProjectFile[];
  afterFiles: ProjectFile[];
  onClose: () => void;
}

export const DiffViewer = ({
  versionNumber,
  beforeFiles,
  afterFiles,
  onClose,
}: DiffViewerProps) => {
  const diffs = buildFileDiffs(beforeFiles, afterFiles);

  const added = diffs.filter((d) => d.isNew).length;
  const deleted = diffs.filter((d) => d.isDeleted).length;
  const modified = diffs.filter((d) => !d.isNew && !d.isDeleted).length;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/40 bg-card/30 shrink-0">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-foreground">Diff — v{versionNumber}</span>
          {added > 0 && (
            <Badge variant="outline" className="text-[10px] py-0 h-4 text-emerald-400 border-emerald-500/30">
              +{added} new
            </Badge>
          )}
          {deleted > 0 && (
            <Badge variant="outline" className="text-[10px] py-0 h-4 text-red-400 border-red-500/30">
              -{deleted} deleted
            </Badge>
          )}
          {modified > 0 && (
            <Badge variant="outline" className="text-[10px] py-0 h-4 text-amber-400 border-amber-500/30">
              ~{modified} modified
            </Badge>
          )}
        </div>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {diffs.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">
          No changes in this version.
        </div>
      ) : (
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-2 space-y-3">
            {diffs.map((diff) => (
              <FileDiffBlock key={diff.path} diff={diff} />
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
};

function FileDiffBlock({ diff }: { diff: FileDiff }) {
  const lines = diffLines(diff.before, diff.after);
  const addedCount = lines.filter((l) => l.kind === "add").length;
  const removedCount = lines.filter((l) => l.kind === "remove").length;

  return (
    <div className="rounded-lg border border-border/40 overflow-hidden text-xs">
      {/* File header */}
      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/40 border-b border-border/40">
        <FileCode2 className="h-3 w-3 text-muted-foreground shrink-0" />
        <span className="font-mono text-foreground truncate flex-1">{diff.path}</span>
        {diff.isNew && (
          <Badge variant="outline" className="text-[10px] py-0 h-4 text-emerald-400 border-emerald-500/30 shrink-0">new</Badge>
        )}
        {diff.isDeleted && (
          <Badge variant="outline" className="text-[10px] py-0 h-4 text-red-400 border-red-500/30 shrink-0">deleted</Badge>
        )}
        <span className="text-emerald-400 shrink-0">+{addedCount}</span>
        <span className="text-red-400 shrink-0">-{removedCount}</span>
      </div>

      {/* Diff lines */}
      <div className="font-mono bg-[#0d1117] overflow-x-auto">
        {lines.map((line, idx) => (
          <DiffLineRow key={idx} line={line} lineNum={idx + 1} />
        ))}
      </div>
    </div>
  );
}

function DiffLineRow({ line, lineNum }: { line: DiffLine; lineNum: number }) {
  const bg =
    line.kind === "add"
      ? "bg-emerald-950/60 text-emerald-300"
      : line.kind === "remove"
      ? "bg-red-950/60 text-red-300"
      : "text-gray-400";

  const prefix =
    line.kind === "add" ? "+" : line.kind === "remove" ? "-" : " ";

  return (
    <div className={`flex gap-0 leading-5 ${bg}`}>
      <span className="select-none w-10 text-right pr-3 text-[10px] text-gray-600 shrink-0 py-px">
        {lineNum}
      </span>
      <span className="select-none w-4 shrink-0 py-px">{prefix}</span>
      <span className="flex-1 py-px pr-3 whitespace-pre">{line.text}</span>
    </div>
  );
}
