"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { MoreHorizontal, Pencil, Trash2, GitBranch, ExternalLink } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import type { Project } from "@/types/project";

interface ProjectCardProps {
  project: Project;
  onRename: (project: Project) => void;
  onDelete: (project: Project) => void;
}

const MODEL_LABELS: Record<string, string> = {
  "claude-sonnet-4-5": "Claude Sonnet 4.5",
  "claude-3-5-sonnet": "Claude 3.5 Sonnet",
  "gpt-4o": "GPT-4o",
  "gpt-4o-mini": "GPT-4o Mini",
  "gemini-2.0-flash": "Gemini 2.0 Flash",
  "gemini-1.5-pro": "Gemini 1.5 Pro",
  "deepseek-v3": "DeepSeek V3",
  "deepseek-r1": "DeepSeek R1",
  "step-3.5-flash": "Step 3.5 Flash (Free)",
  "ollama-llama3.1-8b": "Llama 3.1 8B (Local)",
  "ollama-qwen2.5-coder": "Qwen 2.5 Coder 7B (Local)",
};

export const ProjectCard = ({ project, onRename, onDelete }: ProjectCardProps) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="group relative rounded-xl border border-border/50 bg-card/50 hover:border-border hover:bg-card transition-all duration-200 overflow-hidden">
      {/* Color bar at top */}
      <div className="h-1 w-full bg-gradient-to-r from-primary/60 to-primary/20" />

      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          {/* Project name */}
          <Link
            href={`/project/${project.id}`}
            className="font-semibold text-base leading-tight hover:text-primary transition-colors line-clamp-2"
          >
            {project.name}
          </Link>

          {/* Actions menu */}
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem asChild>
                <Link href={`/project/${project.id}`} className="flex items-center gap-2">
                  <ExternalLink className="h-4 w-4" />
                  Open editor
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => { onRename(project); setMenuOpen(false); }}
                className="flex items-center gap-2"
              >
                <Pencil className="h-4 w-4" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => { onDelete(project); setMenuOpen(false); }}
                className="flex items-center gap-2 text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Meta */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <GitBranch className="h-3 w-3" />
            <span>v{project.currentVersion}</span>
          </div>
          <span>{MODEL_LABELS[project.model] ?? project.model}</span>
        </div>

        <div className="mt-3 text-xs text-muted-foreground">
          Updated {formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true })}
        </div>
      </div>

      {/* Click overlay (except the menu button area) */}
      <Link
        href={`/project/${project.id}`}
        className="absolute inset-0"
        aria-label={`Open ${project.name}`}
      />
      {/* Keep the dropdown above the overlay */}
      <div className="absolute top-3 right-3 z-10">
        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => e.preventDefault()}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem asChild>
              <Link href={`/project/${project.id}`} className="flex items-center gap-2">
                <ExternalLink className="h-4 w-4" />
                Open editor
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onRename(project)}
              className="flex items-center gap-2"
            >
              <Pencil className="h-4 w-4" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete(project)}
              className="flex items-center gap-2 text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};
