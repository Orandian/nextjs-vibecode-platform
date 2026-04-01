"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { SignUpButton, useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, Sparkles } from "lucide-react";

const EXAMPLE_PROMPTS = [
  "Build a kanban board with drag-and-drop columns",
  "Create a markdown notes app with live preview",
  "Make a Pomodoro timer with task tracking",
  "Design a budget tracker with charts and categories",
  "Build a quiz app with score tracking",
];

export const Hero = () => {
  const [prompt, setPrompt] = useState("");
  const { isSignedIn } = useAuth();
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = () => {
    if (!prompt.trim()) return;
    if (isSignedIn) {
      sessionStorage.setItem("initial-prompt", prompt.trim());
      router.push("/dashboard");
    }
    // If not signed in, the SignUpButton wrapper handles it
  };

  const handleExampleClick = (example: string) => {
    setPrompt(example);
    textareaRef.current?.focus();
  };

  const content = (
    <div className="relative max-w-3xl w-full mx-auto text-center space-y-8">
      {/* Badge */}
      <div className="inline-flex items-center gap-2 rounded-full border border-border/50 bg-muted/50 px-4 py-1.5 text-sm text-muted-foreground backdrop-blur-sm">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        AI-powered app builder — 8 models supported
      </div>

      {/* Headline */}
      <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1]">
        Build apps with
        <br />
        <span className="bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent">
          pure vibes
        </span>
      </h1>

      <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto">
        Describe what you want to build. VibeCode generates a complete React app
        in seconds — with live preview, code editor, and version history.
      </p>

      {/* Prompt input */}
      <div className="relative group">
        <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-primary/30 to-primary/10 opacity-0 group-focus-within:opacity-100 blur transition-all duration-300" />
        <div className="relative rounded-xl border border-border/50 bg-card overflow-hidden shadow-lg">
          <Textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Build me a kanban board with drag-and-drop..."
            className="min-h-[120px] text-base resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 p-4 pr-16"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSubmit();
            }}
          />
          <div className="absolute bottom-3 right-3">
            {isSignedIn ? (
              <Button
                size="icon"
                onClick={handleSubmit}
                disabled={!prompt.trim()}
                className="h-9 w-9 rounded-lg shadow-sm"
              >
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <SignUpButton mode="modal">
                <Button
                  size="icon"
                  disabled={!prompt.trim()}
                  className="h-9 w-9 rounded-lg shadow-sm"
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </SignUpButton>
            )}
          </div>
        </div>
      </div>

      {/* Hint */}
      <p className="text-xs text-muted-foreground">
        Press{" "}
        <kbd className="px-1.5 py-0.5 rounded border border-border bg-muted text-xs font-mono">
          ⌘↵
        </kbd>{" "}
        to generate · Free tier includes 10 generations
      </p>

      {/* Example prompts */}
      <div className="flex flex-wrap justify-center gap-2">
        {EXAMPLE_PROMPTS.map((ex) => (
          <button
            key={ex}
            onClick={() => handleExampleClick(ex)}
            className="rounded-full border border-border/50 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-border hover:bg-muted/80 transition-all duration-150"
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section className="relative flex flex-col items-center justify-center min-h-screen pt-16 px-4 overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,hsl(var(--primary)/0.12),transparent)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_50%_110%,hsl(var(--primary)/0.06),transparent)] pointer-events-none" />

      {content}
    </section>
  );
};
