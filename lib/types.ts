/**
 * Shared types for the RAG pipeline.
 * Keeping these in one place keeps the ingestion script, retrieval layer,
 * and API route in sync on the wire format of the vector index.
 */

/** A single retrievable unit of text with its embedding and provenance. */
export interface Chunk {
  /** Stable id, e.g. "onboarding.md#3" */
  id: string;
  /** Source document filename, e.g. "onboarding.md" */
  source: string;
  /** Human-friendly title parsed from the document or filename. */
  title: string;
  /** 0-based position of this chunk within its source document. */
  index: number;
  /** The chunk text. */
  text: string;
  /** Dense embedding vector. Length depends on the embedding model. */
  embedding: number[];
}

/** The on-disk vector index produced by `npm run ingest`. */
export interface VectorIndex {
  /** ISO timestamp of when the index was built. */
  builtAt: string;
  /** Which embedding provider/model produced the vectors. */
  embeddingProvider: string;
  embeddingModel: string;
  /** Dimensionality of every embedding in `chunks`. */
  dimensions: number;
  chunks: Chunk[];
}

/** A retrieved chunk plus its similarity score against the query. */
export interface ScoredChunk extends Chunk {
  score: number;
}

/** A citation surfaced to the UI alongside the answer. */
export interface Citation {
  id: string;
  source: string;
  title: string;
  index: number;
  score: number;
  /** Short preview of the chunk used for grounding. */
  snippet: string;
}
