# VibeCode Platform

AI-powered code generation platform with a Next.js frontend and Cloudflare Worker backend.

## Prerequisites

- Node.js 18+
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/) (`npm i -g wrangler`)
- A [Clerk](https://clerk.com) account (auth)
- A Cloudflare account with KV and R2 enabled

## Setup

### 1. Install dependencies

```bash
# Frontend
npm install

# Worker
cd worker && npm install
```

### 2. Configure Clerk (Auth)

Create a `.env.local` in the project root:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
```

Get these from [Clerk Dashboard](https://dashboard.clerk.com) → API Keys.

### 3. Configure Cloudflare Worker

#### Create KV namespace and R2 bucket

```bash
cd worker

# Create KV namespace
npx wrangler kv namespace create METADATA
# Copy the returned id into wrangler.jsonc → kv_namespaces[0].id

# Create R2 bucket
npx wrangler r2 bucket create vibecode-files
```

#### Update `worker/wrangler.jsonc`

Replace the placeholder KV namespace ID with the one from the command above:

```jsonc
{
  "kv_namespaces": [
    {
      "binding": "METADATA",
      "id": "<your-kv-namespace-id>"
    }
  ]
}
```

#### Create `worker/.dev.vars`

This file holds secrets for local development and is **git-ignored**:

```env
# Clerk JWT verification
CLERK_ISSUER=https://<your-clerk-domain>.clerk.accounts.dev
CLERK_JWKS_URL=https://<your-clerk-domain>.clerk.accounts.dev/.well-known/jwks.json
CLERK_WEBHOOK_SECRET=whsec_...

# AI Provider API Keys (add the ones you want to use)
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
GOOGLE_AI_API_KEY=AIza...
DEEPSEEK_API_KEY=sk-...

# OpenRouter (free models available)
OPENROUTER_API_KEY=sk-or-...

# Ollama (local, no key needed)
OLLAMA_BASE_URL=http://localhost:11434

# CORS
FRONTEND_URL=http://localhost:3000
```

You can get API keys from:
- **Anthropic**: https://console.anthropic.com/settings/keys
- **OpenAI**: https://platform.openai.com/api-keys
- **Google AI**: https://aistudio.google.com/apikey
- **DeepSeek**: https://platform.deepseek.com/api_keys
- **OpenRouter**: https://openrouter.ai/keys (has free models)

#### Deploy secrets to production

```bash
cd worker
npx wrangler secret put CLERK_ISSUER
npx wrangler secret put CLERK_JWKS_URL
npx wrangler secret put CLERK_WEBHOOK_SECRET
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put GOOGLE_AI_API_KEY
npx wrangler secret put DEEPSEEK_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
```

### 4. Ollama (optional, for local models)

```bash
# Install Ollama
brew install ollama

# Pull models
ollama pull llama3.1:8b
ollama pull qwen2.5-coder:7b

# Start Ollama server
ollama serve
```

## Development

```bash
# Terminal 1 — Frontend
npm run dev

# Terminal 2 — Worker
cd worker && npx wrangler dev
```

Frontend runs at http://localhost:3000, worker at http://localhost:8787.

## Production Deployment

```bash
# Deploy worker to Cloudflare
cd worker && npx wrangler deploy

# Deploy frontend to Vercel
vercel deploy
```

## Available AI Models

| Model | Provider | Cost |
|-------|----------|------|
| Claude Sonnet 4.5 | Anthropic | Paid |
| Claude 3.5 Sonnet | Anthropic | Paid |
| GPT-4o / GPT-4o Mini | OpenAI | Paid |
| Gemini 2.0 Flash / 1.5 Pro | Google | Paid |
| DeepSeek V3 / R1 | DeepSeek | Paid |
| Step 3.5 Flash | OpenRouter | Free |
| Llama 3.1 8B | Ollama (local) | Free |
| Qwen 2.5 Coder 7B | Ollama (local) | Free |
