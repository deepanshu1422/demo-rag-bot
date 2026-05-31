/**
 * Vector index loading + cosine-similarity retrieval.
 *
 * The index is a flat JSON file produced by `npm run ingest`. For a demo /
 * small knowledge base this is the right call: zero infra, fully inspectable,
 * and an exact (not approximate) nearest-neighbor search. EVALS.md discusses
 * when you'd graduate to a real vector DB (pgvector, Pinecone, etc.).
 */

import { promises as fs } from "fs";
import path from "path";
import type { ScoredChunk, VectorIndex } from "./types";
import { embedOne } from "./embeddings";
import { getConfig } from "./env";

const INDEX_PATH = path.join(process.cwd(), "data", "index.json");

let cache: VectorIndex | null = null;

/** Load (and cache) the vector index. Returns null if it hasn't been built. */
export async function loadIndex(): Promise<VectorIndex | null> {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(INDEX_PATH, "utf8");
    cache = JSON.parse(raw) as VectorIndex;
    return cache;
  } catch {
    return null;
  }
}

/** Invalidate the in-memory cache (used by the ingest API route). */
export function clearIndexCache(): void {
  cache = null;
}

/**
 * Cosine similarity. Both ingestion and query embeddings are pre-normalized
 * (see lib/embeddings.ts), so this is effectively a dot product — but we
 * compute the full cosine for safety in case a caller passes raw vectors.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export interface RetrievalResult {
  query: string;
  results: ScoredChunk[];
  /** True when retrieval ran but nothing cleared the minimum-score threshold. */
  belowThreshold: boolean;
}

/**
 * Retrieve the top-k most similar chunks for a query.
 * Embeds the query with the SAME embedder used at ingestion time, scores every
 * chunk, sorts, and returns the top-k above the minimum score.
 */
export async function retrieve(
  query: string,
  index: VectorIndex,
  opts?: { topK?: number; minScore?: number },
): Promise<RetrievalResult> {
  const cfg = getConfig();
  const topK = opts?.topK ?? cfg.topK;
  const minScore = opts?.minScore ?? cfg.minScore;

  const queryVec = await embedOne(query);

  const scored: ScoredChunk[] = index.chunks.map((chunk) => ({
    ...chunk,
    score: cosineSimilarity(queryVec, chunk.embedding),
  }));

  scored.sort((a, b) => b.score - a.score);

  const top = scored.slice(0, topK);
  const passing = top.filter((c) => c.score >= minScore);

  return {
    query,
    // If nothing passes the threshold we still return the best-effort top-k so
    // the LLM can decline gracefully rather than getting an empty context.
    results: passing.length > 0 ? passing : top,
    belowThreshold: passing.length === 0,
  };
}
