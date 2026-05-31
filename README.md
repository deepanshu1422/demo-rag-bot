# RAG Chatbot — Production-Grade Retrieval-Augmented Generation

A self-contained, runnable demo of a production RAG pipeline: **document ingestion → chunking → embeddings → vector search → grounded LLM answer with citations**, wrapped in a clean streaming chat UI. Provider-agnostic (Anthropic **or** OpenAI), and it runs end-to-end with **no API key at all** thanks to a local fallback embedder — add a key to turn on real answer generation.

This is a portfolio piece built to demonstrate the skills behind shipping LLM features that actually work in production — not a toy wrapper around a chat endpoint.

> **Live demo:** `<add your Vercel URL>` (deploys key-free in demo mode — see [Deploy](#deploy-a-live-demo-vercel)) · **The differentiator:** decoupled retrieval + source citations + a real eval harness ([`EVALS.md`](./EVALS.md)). To present this to clients, read [`PRESENT.md`](./PRESENT.md).

---

## What it demonstrates

| Skill | Where to look |
|---|---|
| **RAG architecture** end-to-end | `lib/ingest.ts`, `lib/retrieval.ts`, `app/api/chat/route.ts` |
| **Chunking strategy** (heading-aware, overlapping) | `lib/chunk.ts` |
| **Embeddings**, provider-agnostic + batched | `lib/embeddings.ts` |
| **Cosine-similarity vector search** | `lib/retrieval.ts` (`cosineSimilarity`, `retrieve`) |
| **Grounded prompting + citations** | `lib/llm.ts` (system prompt forces "answer only from context, cite `[n]`") |
| **Streaming responses** (NDJSON over a `ReadableStream`) | `app/api/chat/route.ts`, `components/Chat.tsx` |
| **Prompt caching** (Anthropic `cache_control`) | `lib/llm.ts` |
| **Retrieval evals** (Hit@k, MRR, Precision@k) | `scripts/eval.ts`, [`EVALS.md`](./EVALS.md) |
| **Graceful degradation & error handling** | `lib/env.ts`, `app/api/chat/route.ts` |
| **Strong typing throughout** | `lib/types.ts` + TypeScript strict mode |

---

## Architecture

```
                        INGESTION (offline — `npm run ingest`)
   knowledge/*.md ──▶ chunk ──▶ embed (batched) ──▶ data/index.json
   ─────────────      ──────     ───────────────     ──────────────
   sample docs        ~900-char  OpenAI or local     flat JSON vector
                      overlapping  hashing embedder    store (cosine)


                        QUERY (online — per chat message)
   ┌─────────┐   POST /api/chat   ┌────────────────────────────────────────┐
   │ Chat UI │ ──── message ────▶ │ 1. embed query (same embedder)         │
   │ (React) │                    │ 2. cosine-rank all chunks → top-k      │
   │         │ ◀── NDJSON ─────── │ 3. build grounded prompt w/ context    │
   │ answer  │   meta(citations)  │ 4. stream LLM answer (Anthropic/OpenAI)│
   │ +sources│   delta(tokens)... │    · system prompt is prompt-cached    │
   └─────────┘   done             └────────────────────────────────────────┘
                                          │ no API key? → return citations
                                          ▼   + a clear "add a key" message
                                   graceful degradation
```

**Design choices that signal experience:**
- **Retrieval and generation are decoupled and separately testable** — most RAG bugs are retrieval bugs, so retrieval has its own eval harness (see `EVALS.md`).
- **The query and the corpus are embedded with the *same* embedder** — a classic footgun avoided in `lib/embeddings.ts`.
- **Citations stream first** (`meta` frame) so sources render before the answer finishes.
- **The static system prompt is the cache prefix; volatile context comes after** — correct prompt-cache placement, not cargo-culted.
- A **flat JSON index** is the right call for a small corpus (zero infra, exact search); `EVALS.md` covers when to graduate to pgvector/Pinecone.

---

## Run it

Requires Node 18+.

```bash
# 1. Install
npm install

# 2. (Optional) configure a provider — without this, it still runs with a
#    local embedder and shows retrieved sources (answer generation is disabled).
cp .env.example .env.local
#   then set ANTHROPIC_API_KEY (or OPENAI_API_KEY) in .env.local

# 3. Build the vector index from knowledge/*.md
npm run ingest

# 4. Start the app
npm run dev
#   → http://localhost:3000

# 5. (Optional) measure retrieval quality against the golden set
npm run eval
```

### Three ways to run it

| Setup | Embeddings | Answers | Use case |
|---|---|---|---|
| **No key** | local hashing embedder | disabled (shows sources + message) | instant offline demo |
| **`OPENAI_API_KEY`** | `text-embedding-3-small` | `gpt-4o-mini` | full quality, OpenAI |
| **`ANTHROPIC_API_KEY`** | local (or OpenAI if both keys set) | `claude-opus-4-8` | full quality, Claude |

> Anthropic has no public embeddings endpoint, so the Anthropic path uses the local embedder by default. For best retrieval quality with Claude answers, set **both** keys and `EMBEDDING_PROVIDER=openai` — Claude generates, OpenAI embeds.

### Adding your own knowledge
Drop `.md` / `.txt` files into `knowledge/`, re-run `npm run ingest` (or POST `/api/ingest`), and refresh.

---

## Project layout

```
demo-rag-bot/
├── app/
│   ├── api/chat/route.ts      # retrieve + stream grounded answer (NDJSON)
│   ├── api/ingest/route.ts    # rebuild index from the web
│   ├── page.tsx               # home (server component: live status badges)
│   └── layout.tsx
├── components/Chat.tsx        # streaming chat UI with a sources panel
├── lib/
│   ├── env.ts                 # provider resolution + graceful-degradation policy
│   ├── chunk.ts               # heading-aware overlapping chunker
│   ├── embeddings.ts          # OpenAI + deterministic local embedder
│   ├── retrieval.ts           # index loading + cosine top-k
│   ├── llm.ts                 # provider-agnostic grounded generation (+ caching)
│   ├── ingest.ts              # the ingestion pipeline
│   └── types.ts               # shared types (the index wire format)
├── scripts/
│   ├── ingest.ts              # `npm run ingest`
│   └── eval.ts                # `npm run eval` — retrieval metrics
├── knowledge/                 # 3 sample docs (onboarding, billing, account FAQ)
├── EVALS.md                   # how RAG quality is measured (the real signal)
└── .env.example
```

---

## Deploy a live demo (Vercel)

This repo is preconfigured to deploy as a **public, key-free demo**. `vercel.json`
runs `npm run ingest` at build time, so the vector index is built fresh on every
deploy. With no API key set, the app runs in **demo mode**: retrieval and
citations are live (local embedder), written answer generation is disabled and the
UI shows a clear *"demo mode — add a key for full quality"* banner. Nothing to
leak.

```bash
./DEPLOY.sh --prod     # verify (typecheck → ingest → eval → build), then deploy to prod
./DEPLOY.sh            # same, but a preview URL
./DEPLOY.sh --verify   # run the gate only, no deploy
```

Or import the repo at **vercel.com → Add New → Project**, set **Root Directory**
to `ventures/demo-rag-bot`, and Deploy. To enable full-quality answers on your own
deploy, add `OPENAI_API_KEY` (and/or `ANTHROPIC_API_KEY`) in the Vercel dashboard
and redeploy — the banner disappears and answers turn on.

---

## Using this to win AI work

See **[`PRESENT.md`](./PRESENT.md)** for the full playbook: a ready-to-paste GitHub
description + topics, a portfolio blurb for Toptal/Arc/Upwork, a 60–90s Loom
script (RAG → retrieval → citations → evals), the 3 talking points that prove
production experience, and click-by-click Vercel deploy steps.

**Positioning in one line:** *"AI/LLM integration engineer — I build
retrieval-augmented systems that are grounded, cited, and measurably correct, not
demos that hallucinate."* In any screening, **lead with the evals** (`npm run eval`
+ `EVALS.md`): separating retrieval from generation metrics (Hit@k, MRR,
faithfulness) is the clearest signal you've shipped real RAG, not a tutorial.

---

## Tech

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS · `@anthropic-ai/sdk` · `openai`. No vector-DB dependency — the index is a flat, inspectable JSON file by design.
