# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
# Frontend (Next.js) — run from project root
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # ESLint

# Worker (Cloudflare) — run from worker/
cd worker && npx wrangler dev   # Start worker dev server
cd worker && npx wrangler deploy # Deploy worker
```

No test framework is configured.

## Architecture

**VibeCode Platform** — an AI code generation platform with a Next.js 16 frontend and a Cloudflare Worker backend, fully TypeScript.

### Frontend (Next.js 16 App Router)

- **Route groups:** `(marketing)` for public pages, `(auth)` for Clerk sign-in/sign-up, `(app)` for protected app routes (dashboard, project editor, analytics, settings)
- **Auth:** Clerk (`@clerk/nextjs` v7). ClerkProvider wraps the app in `components/providers.tsx`. JWT tokens passed to worker via `Authorization: Bearer` header.
- **UI:** shadcn/ui components in `components/ui/`, Tailwind CSS v4 with CSS variables, `next-themes` for dark/light mode
- **Editor workspace** (`app/(app)/project/[projectId]/`): Monaco code editor, Sandpack preview, chat panel, version timeline, diff viewer — all in `components/editor/`
- **API client:** `lib/api-client.ts` — typed HTTP client that wraps fetch with auth headers and rate-limit handling. All backend calls go through this.
- **State:** No global state library. Two key custom hooks:
  - `hooks/use-project.ts` — project data, files, versions, messages
  - `hooks/use-generate.ts` — AI generation streaming (SSE parsing, abort control)

### Backend (Cloudflare Worker)

- **Framework:** Hono (`worker/src/index.ts`)
- **Auth middleware:** `worker/src/middleware/auth.ts` — validates Clerk JWTs via JWKS. Applied to all `/api/*` routes except webhooks.
- **Storage:** Cloudflare KV for metadata (`project:{id}`, `user-projects:{userId}`, `chat:{projectId}`, `credits:{userId}`), R2 for versioned file snapshots (`{projectId}/v{version}/files.json`)
- **AI providers:** `worker/src/ai/providers.ts` — abstraction over Anthropic, OpenAI, Google, DeepSeek models. `worker/src/ai/prompts.ts` — system prompts and XML file parsing.
- **Routes:** `worker/src/routes/` — project CRUD, AI generation (SSE streaming), chat history, credits, Clerk webhooks

### Key Data Flow

1. Frontend → `api-client.ts` (adds JWT) → Cloudflare Worker
2. Worker validates JWT → accesses KV/R2 → returns response
3. AI generation: Worker calls LLM provider → streams SSE → client parses into text/file events → creates new immutable version in R2

### Path Alias

`@/*` maps to project root (e.g., `@/components/ui/button`).
