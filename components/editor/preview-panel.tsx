"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Monitor, Tablet, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProjectFile } from "@/types/project";

// Sandpack loaded client-side only (heavy bundle)
const SandpackProvider = dynamic(
  () => import("@codesandbox/sandpack-react").then((m) => m.SandpackProvider),
  { ssr: false },
);
const SandpackPreview = dynamic(
  () => import("@codesandbox/sandpack-react").then((m) => m.SandpackPreview),
  { ssr: false },
);

type Viewport = "desktop" | "tablet" | "mobile";

const VIEWPORT_CONFIG: Record<Viewport, { width: string; label: string }> = {
  desktop: { width: "100%", label: "Desktop" },
  tablet: { width: "768px", label: "Tablet" },
  mobile: { width: "390px", label: "Mobile" },
};

interface PreviewPanelProps {
  files: ProjectFile[];
  isGenerating?: boolean;
}

export const PreviewPanel = ({ files, isGenerating = false }: PreviewPanelProps) => {
  const [viewport, setViewport] = useState<Viewport>("desktop");

  // Convert our file list to Sandpack format
  const sandpackFiles = useMemo(() => {
    const result: Record<string, { code: string; active?: boolean }> = {};

    for (const file of files) {
      // Sandpack expects paths with leading slash
      const path = file.path.startsWith("/") ? file.path : `/${file.path}`;
      result[path] = { code: file.content };
    }

    // Ensure App.tsx is the active file
    if (result["/App.tsx"]) {
      result["/App.tsx"].active = true;
    }

    return result;
  }, [files]);

  const hasFiles = Object.keys(sandpackFiles).length > 0;
  const { width } = VIEWPORT_CONFIG[viewport];

  return (
    <div className="flex flex-col h-full bg-background relative overflow-hidden">
      {/* Generating overlay */}
      {isGenerating && (
        <div className="absolute inset-0 z-10 bg-background/60 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Generating…</p>
        </div>
      )}

      {/* Viewport toolbar */}
      {hasFiles && (
        <div className="flex items-center justify-center gap-1 py-1.5 px-3 border-b border-border/40 bg-card/30 shrink-0">
          <Button
            variant={viewport === "desktop" ? "secondary" : "ghost"}
            size="icon"
            className="h-7 w-7"
            title="Desktop"
            onClick={() => setViewport("desktop")}
          >
            <Monitor className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={viewport === "tablet" ? "secondary" : "ghost"}
            size="icon"
            className="h-7 w-7"
            title="Tablet (768px)"
            onClick={() => setViewport("tablet")}
          >
            <Tablet className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant={viewport === "mobile" ? "secondary" : "ghost"}
            size="icon"
            className="h-7 w-7"
            title="Mobile (390px)"
            onClick={() => setViewport("mobile")}
          >
            <Smartphone className="h-3.5 w-3.5" />
          </Button>
          {viewport !== "desktop" && (
            <span className="text-[10px] text-muted-foreground ml-1">
              {VIEWPORT_CONFIG[viewport].width}
            </span>
          )}
        </div>
      )}

      {hasFiles ? (
        /* Scrollable container so narrow viewports can be centered */
        <div className="flex-1 min-h-0 overflow-auto bg-[#f0f0f0] dark:bg-[#1a1a1a] flex justify-center">
          <div
            className="h-full bg-white transition-all duration-200"
            style={{ width, minHeight: "100%" }}
          >
            <SandpackProvider
              template="react-ts"
              files={sandpackFiles}
              options={{
                externalResources: [
                  "https://cdn.tailwindcss.com",
                ],
                autorun: true,
                recompileMode: "delayed",
                recompileDelay: 500,
              }}
              customSetup={{
                dependencies: {
                  "lucide-react": "latest",
                  recharts: "latest",
                  "date-fns": "latest",
                },
              }}
              theme="auto"
            >
              <SandpackPreview
                style={{ height: "100%", border: "none" }}
                showNavigator={false}
                showOpenInCodeSandbox={false}
              />
            </SandpackProvider>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-center p-8">
          <div className="text-muted-foreground">
            <p className="text-sm">No files yet.</p>
            <p className="text-xs mt-1">Send a prompt to generate your app.</p>
          </div>
        </div>
      )}
    </div>
  );
};
