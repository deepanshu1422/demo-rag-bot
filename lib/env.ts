/**
 * Centralized, typed environment resolution.
 *
 * The whole app is provider-agnostic: it works with either Anthropic or OpenAI,
 * and degrades gracefully when no key is present (the UI shows a clear message
 * instead of crashing). All of that policy lives here so the rest of the code
 * just asks `getConfig()` what to do.
 */

export type Provider = "anthropic" | "openai";
export type EmbeddingProvider = "openai" | "local";

export interface AppConfig {
  llmProvider: Provider;
  embeddingProvider: EmbeddingProvider;
  embeddingModel: string;
  anthropicApiKey?: string;
  anthropicModel: string;
  openaiApiKey?: string;
  openaiModel: string;
  openaiEmbeddingModel: string;
  topK: number;
  minScore: number;
  /** True when a usable LLM key exists. When false, the chat route degrades. */
  llmReady: boolean;
}

function num(value: string | undefined, fallback: number): number {
  const n = value ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export function getConfig(): AppConfig {
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY?.trim() || undefined;
  const openaiApiKey = process.env.OPENAI_API_KEY?.trim() || undefined;

  // Resolve the LLM provider: explicit env wins, otherwise infer from keys.
  let llmProvider: Provider;
  const explicit = process.env.LLM_PROVIDER?.trim().toLowerCase();
  if (explicit === "anthropic" || explicit === "openai") {
    llmProvider = explicit;
  } else if (anthropicApiKey) {
    llmProvider = "anthropic";
  } else {
    llmProvider = "openai";
  }

  // Resolve the embedding provider. Anthropic has no public embeddings API,
  // so when the LLM is Anthropic we either use OpenAI embeddings (if a key is
  // present and requested) or a deterministic local embedder for the demo.
  const explicitEmbed = process.env.EMBEDDING_PROVIDER?.trim().toLowerCase();
  let embeddingProvider: EmbeddingProvider;
  if (explicitEmbed === "openai" || explicitEmbed === "local") {
    embeddingProvider = explicitEmbed;
  } else if (openaiApiKey) {
    embeddingProvider = "openai";
  } else {
    embeddingProvider = "local";
  }
  // If openai embeddings were requested but no key exists, fall back to local.
  if (embeddingProvider === "openai" && !openaiApiKey) {
    embeddingProvider = "local";
  }

  const openaiEmbeddingModel =
    process.env.OPENAI_EMBEDDING_MODEL?.trim() || "text-embedding-3-small";

  const llmReady =
    (llmProvider === "anthropic" && !!anthropicApiKey) ||
    (llmProvider === "openai" && !!openaiApiKey);

  return {
    llmProvider,
    embeddingProvider,
    embeddingModel:
      embeddingProvider === "openai" ? openaiEmbeddingModel : "local-hash-256",
    anthropicApiKey,
    anthropicModel: process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-4-8",
    openaiApiKey,
    openaiModel: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    openaiEmbeddingModel,
    topK: Math.max(1, num(process.env.RAG_TOP_K, 4)),
    minScore: num(process.env.RAG_MIN_SCORE, 0.15),
    llmReady,
  };
}
