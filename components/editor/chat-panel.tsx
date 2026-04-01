"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ArrowUp,
  Square,
  Paperclip,
  Bot,
  User,
  GitBranch,
  Loader2,
  X,
} from "lucide-react";
import type { ChatMessage, ImageAttachment } from "@/types/chat";

const MODELS = [
  { value: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { value: "claude-3-5-sonnet", label: "Claude 3.5 Sonnet" },
  { value: "gpt-4o", label: "GPT-4o" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini" },
  { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
  { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
  { value: "deepseek-v3", label: "DeepSeek V3" },
  { value: "deepseek-r1", label: "DeepSeek R1" },
  { value: "step-3.5-flash", label: "Step 3.5 Flash (Free)" },
  { value: "ollama-llama3.1-8b", label: "Llama 3.1 8B (Local)" },
  { value: "ollama-qwen2.5-coder", label: "Qwen 2.5 Coder 7B (Local)" },
];

interface ChatPanelProps {
  messages: ChatMessage[];
  isGenerating: boolean;
  model: string;
  onModelChange: (model: string) => void;
  onSend: (prompt: string, images?: ImageAttachment[]) => void;
  onAbort: () => void;
}

export const ChatPanel = ({
  messages,
  isGenerating,
  model,
  onModelChange,
  onSend,
  onAbort,
}: ChatPanelProps) => {
  const [input, setInput] = useState("");
  const [images, setImages] = useState<ImageAttachment[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;
    onSend(trimmed, images.length > 0 ? images : undefined);
    setInput("");
    setImages([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const newImages: ImageAttachment[] = await Promise.all(
      files.map(
        (file) =>
          new Promise<ImageAttachment>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = reader.result as string;
              const base64 = dataUrl.split(",")[1];
              resolve({ base64, mediaType: file.type, name: file.name });
            };
            reader.readAsDataURL(file);
          }),
      ),
    );
    setImages((prev) => [...prev, ...newImages]);
    e.target.value = "";
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Messages */}
      <ScrollArea className="flex-1 min-h-0 px-3 py-3">
        <div className="space-y-4">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 text-center text-muted-foreground text-sm px-4">
              <Bot className="h-8 w-8 mb-2 opacity-40" />
              <p>Describe what you want to build or change.</p>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className="space-y-1.5">
              {/* Role badge */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {msg.role === "user" ? (
                  <>
                    <User className="h-3 w-3" />
                    <span>You</span>
                  </>
                ) : (
                  <>
                    <Bot className="h-3 w-3 text-primary" />
                    <span className="text-primary">AI</span>
                    {msg.model && (
                      <span className="opacity-60">
                        · {MODELS.find((m) => m.value === msg.model)?.label ?? msg.model}
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* Message bubble */}
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  msg.role === "user"
                    ? "bg-muted/60"
                    : "bg-card border border-border/40"
                }`}
              >
                {/* Image attachments */}
                {msg.images && msg.images.length > 0 && (
                  <div className="flex gap-2 mb-2 flex-wrap">
                    {msg.images.map((img, i) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={i}
                        src={`data:${img.mediaType};base64,${img.base64}`}
                        alt={img.name ?? `Image ${i + 1}`}
                        className="rounded max-h-24 max-w-[120px] object-cover border border-border/40"
                      />
                    ))}
                  </div>
                )}

                {msg.role === "assistant" ? (
                  <div className="prose prose-sm prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                    {msg.content ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {msg.content}
                      </ReactMarkdown>
                    ) : (
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Generating…
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}

                {/* Version badge */}
                {msg.versionNumber !== undefined && (
                  <div className="mt-2">
                    <Badge
                      variant="outline"
                      className="text-xs gap-1 text-muted-foreground"
                    >
                      <GitBranch className="h-3 w-3" />
                      v{msg.versionNumber}
                      {msg.changedFiles && msg.changedFiles.length > 0 && (
                        <span className="opacity-60">
                          · {msg.changedFiles.length} file
                          {msg.changedFiles.length !== 1 ? "s" : ""} changed
                        </span>
                      )}
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          ))}

          <div ref={endRef} />
        </div>
      </ScrollArea>

      {/* Input area */}
      <div className="border-t border-border/40 p-3 space-y-2">
        {/* Image previews */}
        {images.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {images.map((img, i) => (
              <div key={i} className="relative group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:${img.mediaType};base64,${img.base64}`}
                  alt={img.name ?? `Image ${i + 1}`}
                  className="rounded h-12 w-12 object-cover border border-border/40"
                />
                <button
                  onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                  className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <div className="relative">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe a change… (⌘↵ to send)"
            className="min-h-[80px] max-h-[200px] resize-none pr-10 text-sm bg-card border-border/50 focus-visible:ring-1"
            disabled={isGenerating}
          />
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Model selector */}
            <Select value={model} onValueChange={onModelChange}>
              <SelectTrigger className="h-7 text-xs w-auto min-w-[130px] border-border/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72 overflow-y-auto">
                {MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="text-xs">
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Image attach */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => fileRef.current?.click()}
                    disabled={isGenerating}
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Attach image</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Send / Abort */}
          {isGenerating ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={onAbort}
              className="h-7 gap-1.5 text-xs"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleSend}
              disabled={!input.trim()}
              className="h-7 gap-1.5 text-xs"
            >
              <ArrowUp className="h-3 w-3" />
              Send
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
