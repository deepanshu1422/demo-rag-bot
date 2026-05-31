/**
 * Provider-agnostic embedding layer.
 *
 * Two backends:
 *  1. OpenAI  — real dense embeddings (text-embedding-3-small by default).
 *  2. local   — a deterministic hashing embedder so the demo runs end-to-end
 *               with NO API key. It is intentionally simple (bag-of-words
 *               hashed into a fixed-width vector + L2 normalize). Retrieval
 *               quality is weaker than a real model, but it is fully offline,
 *               free, and good enough to show the pipeline working.
 *
 * Both backends return L2-normalized vectors so that cosine similarity reduces
 * to a dot product downstream.
 */

import OpenAI from "openai";
import { getConfig, type AppConfig } from "./env";

const LOCAL_DIM = 256;

/** L2-normalize a vector in place and return it. */
function normalize(v: number[]): number[] {
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= norm;
  return v;
}

/** Cheap, stable string hash (FNV-1a) for the local embedder. */
function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministic local embedder. Tokenizes, hashes each token into one of
 * LOCAL_DIM buckets with a sign, accumulates, then normalizes. Includes simple
 * bigrams to capture a little word-order signal.
 */
function embedLocal(text: string): number[] {
  const vec = new Array<number>(LOCAL_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const add = (token: string) => {
    const h = fnv1a(token);
    const bucket = h % LOCAL_DIM;
    const sign = (h & 0x100) === 0 ? 1 : -1;
    vec[bucket] += sign;
  };

  for (let i = 0; i < tokens.length; i++) {
    add(tokens[i]);
    if (i + 1 < tokens.length) add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return normalize(vec);
}

let openaiClient: OpenAI | null = null;
function getOpenAI(cfg: AppConfig): OpenAI {
  if (!cfg.openaiApiKey) {
    throw new Error("OPENAI_API_KEY is required for OpenAI embeddings.");
  }
  if (!openaiClient) openaiClient = new OpenAI({ apiKey: cfg.openaiApiKey });
  return openaiClient;
}

/** Embed a batch of texts. Returns L2-normalized vectors, one per input. */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const cfg = getConfig();
  if (texts.length === 0) return [];

  if (cfg.embeddingProvider === "openai") {
    const client = getOpenAI(cfg);
    const res = await client.embeddings.create({
      model: cfg.openaiEmbeddingModel,
      input: texts,
    });
    // Preserve order; OpenAI returns `index` to be safe.
    const out: number[][] = new Array(texts.length);
    for (const item of res.data) out[item.index] = normalize(item.embedding as number[]);
    return out;
  }

  return texts.map(embedLocal);
}

/** Embed a single text. */
export async function embedOne(text: string): Promise<number[]> {
  const [v] = await embedBatch([text]);
  return v;
}

export function embeddingDimensions(): number {
  const cfg = getConfig();
  if (cfg.embeddingProvider === "openai") {
    // text-embedding-3-small = 1536, 3-large = 3072. Resolved at runtime from
    // the actual response, so this is only a hint for display.
    return cfg.openaiEmbeddingModel.includes("large") ? 3072 : 1536;
  }
  return LOCAL_DIM;
}
