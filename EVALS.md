# Evaluating RAG Quality

Building a RAG chatbot is easy. Knowing whether it's *good* — and proving it stays good as you change chunking, embeddings, prompts, or models — is the hard part, and the part that separates a demo from production. This document describes how I measure and regression-test RAG quality.

The core principle: **evaluate retrieval and generation separately, then end-to-end.** Most "the bot gave a wrong answer" bugs are actually retrieval failures — the right passage never made it into the context window, so no amount of prompt engineering on the LLM side could have helped. Splitting the two lets you localize failures fast.

```
              ┌──────────────┐      ┌──────────────┐      ┌──────────────┐
  query ────▶ │  RETRIEVAL   │ ───▶ │  GENERATION  │ ───▶ │  END-TO-END  │
              │  metrics     │      │  metrics     │      │  metrics     │
              └──────────────┘      └──────────────┘      └──────────────┘
              Hit@k, MRR,           faithfulness,         answer correctness,
              Precision@k,          citation accuracy,    refusal correctness
              Recall@k, nDCG        answer relevance
```

## 1. Retrieval evaluation (implemented: `npm run eval`)

Retrieval is evaluated against a **golden set** — labeled `(question → expected source)` pairs. The `scripts/eval.ts` harness in this repo computes:

| Metric | What it tells you | Why it matters |
|---|---|---|
| **Hit@k** | Did *any* relevant chunk land in the top-k? | The ceiling on answer quality — if it's not retrieved, it can't be cited. |
| **MRR** (mean reciprocal rank) | How high up was the first relevant chunk? | Rewards putting the best chunk first; the LLM weights early context more. |
| **Precision@k** | What fraction of the top-k was relevant? | High precision = less distracting context = fewer hallucinations. |
| **Recall@k** | Of all relevant chunks, how many were retrieved? | Matters for multi-hop questions needing several passages. |
| **nDCG@k** | Rank-weighted relevance with graded labels | The "real" IR metric when relevance isn't just binary. |

**How the golden set is built in production:** start with 30–50 hand-written questions from SMEs, then continuously mine real user queries from logs, have a human (or a strong LLM-as-judge with spot-checking) label which source should answer each, and version the set in git. Aim for 100–300 cases covering the long tail, not just the happy path.

**What you tune against it:** chunk size and overlap (`lib/chunk.ts` — the single biggest lever), the embedding model, `top_k`, the minimum-score threshold, and whether to add a reranker or hybrid (BM25 + vector) search. Every change is a measurable before/after on the same golden set.

## 2. Generation evaluation

Given correct retrieval, is the *answer* good? Hold retrieval fixed (pass the gold chunks) so you isolate the generator. Key metrics, typically scored by an LLM-as-judge with a rubric:

- **Faithfulness / groundedness** — is every claim supported by the retrieved context? This is the anti-hallucination metric. Decompose the answer into atomic claims and check each against the context.
- **Citation accuracy** — do the `[n]` citations actually point at passages that support the claim? (Easy to make a model cite *something*; harder to cite the *right* thing.)
- **Answer relevance** — does it actually address the question asked?
- **Refusal correctness** — when the answer truly isn't in the docs, does it say "I couldn't find that" instead of inventing one? Include negative cases in the eval set explicitly.

## 3. End-to-end evaluation

Run the full pipeline (retrieve → generate) and score **answer correctness** against reference answers. Combine an LLM-judge for semantic correctness with cheap deterministic checks (does the answer contain the expected fact? does it cite the expected source?).

## 4. Operational signals (production)

Offline metrics aren't enough. In production I also watch:

- **Retrieval score distribution** — a drop in mean top-1 similarity flags index drift or out-of-domain queries.
- **"No answer found" rate** — sudden spikes mean a knowledge gap or a broken ingestion run.
- **User feedback** (👍/👎) and **citation click-through** — real relevance signal.
- **Latency / cost per query** — broken out by retrieval vs. generation; prompt caching (already wired up in `lib/llm.ts`) keeps the generation prefix cost ~0.1×.

## 5. Regression testing & CI

The golden-set eval runs in CI on every change to chunking, prompts, retrieval params, or the model. A merge is blocked if Hit@k or faithfulness drops more than a set tolerance versus `main`. This is what makes RAG changes *safe* rather than vibes-based — you can swap the embedding model and immediately see whether retrieval got better or worse.

## Tooling note

This repo ships a dependency-free harness so it runs anywhere. In a larger system I'd reach for **Ragas** (faithfulness / answer-relevance / context-precision out of the box), **promptfoo** or **DeepEval** for snapshot/regression testing, and **TruLens** or **LangSmith** for tracing and online eval. The metrics and methodology above are the same regardless of tool.
