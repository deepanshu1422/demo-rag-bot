# PRESENT.md — How to use this demo to win AI work

This repo is a **live portfolio piece**. Its job is to make a client (or a Toptal /
Arc / Upwork reviewer) believe, in under 2 minutes, that you have *shipped*
retrieval-augmented generation in production — not followed a tutorial.

The differentiator is not "I built a chatbot." It's: **decoupled retrieval, source
citations, and a real evaluation harness (Hit@k, MRR, faithfulness).** Lead with
that every time.

---

## (a) GitHub repo description + topics

**Description (the one-liner under the repo name):**

> Production-grade Retrieval-Augmented Generation (RAG) in Next.js + TypeScript: ingestion → chunking → embeddings → cosine vector search → grounded, cited answers, with a retrieval-eval harness (Hit@k, MRR). Provider-agnostic (OpenAI / Anthropic). Runs key-free in demo mode.

**Topics (paste into "Topics" on the repo page):**

```
rag  retrieval-augmented-generation  llm  embeddings  vector-search
openai  anthropic  nextjs  typescript  ai  semantic-search  chatbot
prompt-engineering  llm-evaluation  citations  streaming
```

**Pin it** on your GitHub profile and put the live Vercel URL in the repo's
"Website" field so the demo is one click from the repo.

---

## (b) Paste-ready portfolio blurb (Toptal / Arc / Upwork)

> **AI / LLM Integration Engineer — Retrieval-Augmented Generation**
>
> I build LLM features that are grounded, cited, and *measurably* correct — not
> demos that hallucinate. Example (live + open source): a production-shaped RAG
> pipeline — document ingestion → heading-aware chunking → batched embeddings →
> cosine vector search → grounded answer generation with inline `[n]` source
> citations and streaming — wrapped in a clean Next.js/TypeScript app.
>
> The part that matters: **retrieval and generation are decoupled and separately
> evaluated.** It ships a retrieval-eval harness (Hit@k, MRR, Precision@k) over a
> golden set, plus a documented methodology for generation faithfulness and
> citation accuracy — the regression safety net that lets you change chunking,
> embeddings, or models without silently breaking answer quality. Provider-agnostic
> (OpenAI or Anthropic), with prompt caching and graceful degradation.
>
> Live demo: <YOUR_VERCEL_URL> · Code: <YOUR_GITHUB_URL>

Keep the two `<...>` placeholders updated. The live link is what converts.

---

## (c) Loom script (60–90 seconds) — the seniority signal

Record yourself screen-sharing the live demo with the repo open in a second tab.
Read this almost verbatim; the goal is to hit RAG → retrieval → citations → evals
in that order, because **evals are the senior signal** and you end on them.

> **[0:00 — frame the problem, 10s]**
> "Most RAG demos are a chat box wrapped around an LLM, and they hallucinate. This
> one is built the way you'd ship it in production. Let me show you the four things
> that matter."
>
> **[0:10 — RAG pipeline, 15s]**
> "On ingestion, documents are chunked heading-aware with overlap, embedded in
> batches, and written to a vector index. The query path embeds your question with
> the *same* embedder — that same-embedder detail is a classic footgun — then does
> a cosine search to pull the top-k chunks."
>
> **[0:25 — retrieval + citations, 25s]**
> "I'll ask: *'What is the refund window?'* Watch — the sources panel renders
> first, before the answer, because citations stream ahead of tokens. Each source
> shows the document, the chunk, and its similarity score, and the `[n]` markers in
> the answer map to these exact chunks. Now the money shot: I'll ask something
> *not* in the docs" — *[ask an off-topic question]* — "and instead of inventing an
> answer, it declines. Grounded, not guessing."
>
> **[0:50 — evals, the differentiator, 30s]**
> "Here's what separates this from a tutorial." *[switch to terminal, run
> `npm run eval`]* "Retrieval is evaluated *in isolation* from generation against a
> golden set — because most 'wrong answer' bugs are actually retrieval bugs. This
> reports Hit@k, MRR, and Precision@k. So when I change chunk size, the embedding
> model, or top-k, I get a measurable before/after instead of vibes. `EVALS.md`
> extends this to generation faithfulness, citation accuracy, and CI regression
> gates."
>
> **[1:20 — close, 10s]**
> "Decoupled retrieval, real citations, and an eval harness — that's production
> RAG. Code and the live demo are linked below. Happy to walk through the
> chunking or prompt-cache trade-offs on a call."

Tips: have the terminal pre-`cd`'d, run `npm run ingest` once before recording so
the index exists, and trim dead air. Under 90 seconds beats "complete."

---

## (d) The 3 talking points that prove production experience

Use these in screening calls and written proposals. Each is a thing tutorials
*don't* do.

1. **"I evaluate retrieval and generation separately."**
   Most wrong answers are retrieval failures — the right passage never reached the
   context window, so no prompt engineering could fix it. Splitting the metrics
   (Hit@k/MRR for retrieval; faithfulness/citation-accuracy for generation)
   localizes failures fast and makes model/chunking swaps a measurable before/after.
   *(See `scripts/eval.ts` and `EVALS.md`.)*

2. **"Grounding is enforced and verifiable, with refusal as a first-class case."**
   The system prompt forces answer-only-from-context with `[n]` citations, the UI
   maps every citation back to the exact retrieved chunk and score, and off-topic
   questions get a refusal instead of a hallucination — and I put negative cases in
   the eval set on purpose. *(See `lib/llm.ts` and the citations panel.)*

3. **"It's engineered for production realities, not a happy-path demo."**
   Provider-agnostic (OpenAI/Anthropic), correct prompt-cache placement (static
   system prompt as the cache prefix, volatile context after), batched embeddings,
   streaming over newline-delimited JSON, graceful degradation when a key or the
   index is missing, and strict TypeScript throughout. I can also speak to *when*
   the flat JSON index should graduate to pgvector/Pinecone and when to add a
   reranker or hybrid BM25+vector search. *(See `lib/env.ts`, `lib/embeddings.ts`,
   `app/api/chat/route.ts`.)*

---

## (e) Deploy it live to Vercel (click steps)

You want a single linkable URL that works for anyone, with no key leaked. The repo
is preconfigured for exactly that — `vercel.json` runs `npm run ingest` at build,
and with no API key the app runs in **demo mode** (live retrieval + citations,
answer generation shows a friendly "add a key" message and a banner).

### Fastest path — the script
```bash
cd ventures/demo-rag-bot
./DEPLOY.sh --prod        # verifies (typecheck/ingest/eval/build) then deploys to prod
```
On first run the Vercel CLI asks you to log in and link/create the project — accept
the defaults. It prints the live URL when done. Put that URL in (a) and (b).

### Dashboard path — no CLI
1. Push this repo to GitHub (it can live in a monorepo).
2. Go to **vercel.com → Add New → Project → Import** your GitHub repo.
3. Set **Root Directory** to `ventures/demo-rag-bot` (Vercel will auto-detect
   Next.js; `vercel.json` supplies the build command). Click **Deploy**.
4. Open the generated URL — it's live in demo mode immediately. Confirm the
   "Demo mode" banner shows and that asking a sample question renders sources.
5. Copy the production URL into your repo's **Website** field and into your
   Toptal / Arc / Upwork profile.

### Optional — full-quality answers on your own deploy
In **Vercel → Project → Settings → Environment Variables**, add
`OPENAI_API_KEY` (recommended — enables real embeddings *and* answers) and/or
`ANTHROPIC_API_KEY`, then **Redeploy**. The build re-runs ingest with the real
embedder, the "Demo mode" banner disappears, and written answers turn on.
For a *public* portfolio link, leave keys unset so nothing can leak.

---

## One-line reminder

The demo opens the door; the **evals close it.** Whenever you have 30 seconds of a
reviewer's attention, spend it on `npm run eval` and `EVALS.md`.
