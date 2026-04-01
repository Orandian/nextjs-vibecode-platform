/**
 * worker/src/ai/providers.ts
 *
 * Unified AI provider abstraction for Claude, GPT-4o, Gemini, and DeepSeek.
 * All providers return a ReadableStream of SSE-compatible text chunks.
 * The caller (generate route) is responsible for forwarding this to the client.
 */

import type { Env } from "../types";
import type { ChatMessage } from "../types/project";

export const MODELS = {
  // Anthropic
  "claude-sonnet-4-5": {
    id: "claude-sonnet-4-5-20250929",
    name: "Claude Sonnet 4.5",
    provider: "anthropic" as const,
    maxTokens: 16000,
  },
  "claude-3-5-sonnet": {
    id: "claude-3-5-sonnet-20241022",
    name: "Claude 3.5 Sonnet",
    provider: "anthropic" as const,
    maxTokens: 8192,
  },
  // OpenAI
  "gpt-4o": {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "openai" as const,
    maxTokens: 16384,
  },
  "gpt-4o-mini": {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "openai" as const,
    maxTokens: 16384,
  },
  // Google
  "gemini-2.0-flash": {
    id: "gemini-2.0-flash",
    name: "Gemini 2.0 Flash",
    provider: "google" as const,
    maxTokens: 8192,
  },
  "gemini-1.5-pro": {
    id: "gemini-1.5-pro",
    name: "Gemini 1.5 Pro",
    provider: "google" as const,
    maxTokens: 8192,
  },
  // DeepSeek
  "deepseek-v3": {
    id: "deepseek-chat",
    name: "DeepSeek V3",
    provider: "deepseek" as const,
    maxTokens: 8000,
  },
  "deepseek-r1": {
    id: "deepseek-reasoner",
    name: "DeepSeek R1",
    provider: "deepseek" as const,
    maxTokens: 8000,
  },
  // Ollama (local)
  "ollama-llama3.1-8b": {
    id: "llama3.1:8b",
    name: "Llama 3.1 8B",
    provider: "ollama" as const,
    maxTokens: 16384,
  },
  "ollama-qwen2.5-coder": {
    id: "qwen2.5-coder:7b",
    name: "Qwen 2.5 Coder 7B",
    provider: "ollama" as const,
    maxTokens: 16384,
  },
  // OpenRouter
  "step-3.5-flash": {
    id: "stepfun/step-3.5-flash:free",
    name: "Step 3.5 Flash",
    provider: "openrouter" as const,
    maxTokens: 8192,
  },
} as const;

export type ModelKey = keyof typeof MODELS;

export function getModel(modelKey: string) {
  return MODELS[modelKey as ModelKey] ?? MODELS["claude-sonnet-4-5"];
}

// ---------- Anthropic ----------

export async function streamAnthropic(
  env: Env,
  modelId: string,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens: number,
): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "interleaved-thinking-2025-05-14",
    },
    body: JSON.stringify({
      model: modelId,
      max_tokens: maxTokens,
      system: systemPrompt,
      stream: true,
      messages: messages
        .filter((m) => m.role !== "system")
        .map((m) => ({
          role: m.role,
          content: m.images?.length
            ? [
                ...m.images.map((img) => ({
                  type: "image" as const,
                  source: {
                    type: "base64" as const,
                    media_type: img.mediaType,
                    data: img.base64,
                  },
                })),
                { type: "text" as const, text: m.content },
              ]
            : m.content,
        })),
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic API error ${response.status}: ${err}`);
  }

  return transformAnthropicStream(response.body!);
}

function transformAnthropicStream(
  body: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              let text = "";
              if (parsed.type === "content_block_delta") {
                text = parsed.delta?.text ?? parsed.delta?.thinking ?? "";
              }
              if (text) {
                controller.enqueue(encoder.encode(text));
              }
            } catch {
              // skip malformed lines
            }
          }
        }
      }
      controller.close();
    },
  });
}

// ---------- OpenAI ----------

export async function streamOpenAI(
  env: Env,
  modelId: string,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens: number,
): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: modelId,
      max_tokens: maxTokens,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages
          .filter((m) => m.role !== "system")
          .map((m) => ({
            role: m.role,
            content: m.images?.length
              ? [
                  ...m.images.map((img) => ({
                    type: "image_url" as const,
                    image_url: {
                      url: `data:${img.mediaType};base64,${img.base64}`,
                    },
                  })),
                  { type: "text" as const, text: m.content },
                ]
              : m.content,
          })),
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${err}`);
  }

  return transformOpenAIStream(response.body!);
}

function transformOpenAIStream(
  body: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              const text = parsed.choices?.[0]?.delta?.content ?? "";
              if (text) controller.enqueue(encoder.encode(text));
            } catch {
              // skip
            }
          }
        }
      }
      controller.close();
    },
  });
}

// ---------- Google Gemini ----------

export async function streamGemini(
  env: Env,
  modelId: string,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens: number,
): Promise<ReadableStream<Uint8Array>> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:streamGenerateContent?alt=sse&key=${env.GOOGLE_AI_API_KEY}`;

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: m.images?.length
        ? [
            ...m.images.map((img) => ({
              inlineData: { mimeType: img.mediaType, data: img.base64 },
            })),
            { text: m.content },
          ]
        : [{ text: m.content }],
    }));

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { maxOutputTokens: maxTokens },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${err}`);
  }

  return transformGeminiStream(response.body!);
}

function transformGeminiStream(
  body: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            try {
              const parsed = JSON.parse(data);
              const text =
                parsed.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
              if (text) controller.enqueue(encoder.encode(text));
            } catch {
              // skip
            }
          }
        }
      }
      controller.close();
    },
  });
}

// ---------- DeepSeek ----------

export async function streamDeepSeek(
  env: Env,
  modelId: string,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens: number,
): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: modelId,
      max_tokens: maxTokens,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages
          .filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`DeepSeek API error ${response.status}: ${err}`);
  }

  return transformOpenAIStream(response.body!); // DeepSeek uses OpenAI-compatible SSE
}

// ---------- OpenRouter ----------

export async function streamOpenRouter(
  env: Env,
  modelId: string,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens: number,
): Promise<ReadableStream<Uint8Array>> {
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: maxTokens,
        stream: true,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages
            .filter((m) => m.role !== "system")
            .map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    },
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${err}`);
  }

  return transformOpenAIStream(response.body!); // OpenRouter uses OpenAI-compatible SSE
}

// ---------- Ollama (local) ----------

export async function streamOllama(
  env: Env,
  modelId: string,
  systemPrompt: string,
  messages: ChatMessage[],
  maxTokens: number,
): Promise<ReadableStream<Uint8Array>> {
  const baseUrl = env.OLLAMA_BASE_URL || "http://localhost:11434";

  const response = await fetch(`${baseUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: modelId,
      max_tokens: maxTokens,
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages
          .filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role, content: m.content })),
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Ollama API error ${response.status}: ${err}`);
  }

  return transformOpenAIStream(response.body!); // Ollama uses OpenAI-compatible SSE
}

// ---------- Unified stream function ----------

export async function streamFromModel(
  env: Env,
  modelKey: string,
  systemPrompt: string,
  messages: ChatMessage[],
): Promise<ReadableStream<Uint8Array>> {
  const model = getModel(modelKey);

  switch (model.provider) {
    case "anthropic":
      return streamAnthropic(
        env,
        model.id,
        systemPrompt,
        messages,
        model.maxTokens,
      );
    case "openai":
      return streamOpenAI(
        env,
        model.id,
        systemPrompt,
        messages,
        model.maxTokens,
      );
    case "google":
      return streamGemini(
        env,
        model.id,
        systemPrompt,
        messages,
        model.maxTokens,
      );
    case "deepseek":
      return streamDeepSeek(
        env,
        model.id,
        systemPrompt,
        messages,
        model.maxTokens,
      );
    case "openrouter":
      return streamOpenRouter(
        env,
        model.id,
        systemPrompt,
        messages,
        model.maxTokens,
      );
    case "ollama":
      return streamOllama(
        env,
        model.id,
        systemPrompt,
        messages,
        model.maxTokens,
      );
    default:
      throw new Error(`Unknown provider for model: ${modelKey}`);
  }
}
