/**
 * Ingestion pipeline (shared between the CLI script and the /api/ingest route).
 *
 * Flow:  read knowledge/*.{md,txt}  →  chunk  →  embed (batched)  →  write index
 *
 * The output is a single flat JSON file at data/index.json that the retrieval
 * layer loads at query time.
 */

import { promises as fs } from "fs";
import path from "path";
import { chunkDocument, extractTitle } from "./chunk";
import { embedBatch, embeddingDimensions } from "./embeddings";
import { getConfig } from "./env";
import type { Chunk, VectorIndex } from "./types";

const KNOWLEDGE_DIR = path.join(process.cwd(), "knowledge");
const INDEX_PATH = path.join(process.cwd(), "data", "index.json");

export interface IngestStats {
  documents: number;
  chunks: number;
  dimensions: number;
  embeddingProvider: string;
  embeddingModel: string;
  indexPath: string;
}

/** Read every .md/.markdown/.txt file in the knowledge directory. */
async function readKnowledgeFiles(): Promise<{ filename: string; content: string }[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(KNOWLEDGE_DIR);
  } catch {
    throw new Error(
      `Knowledge directory not found at ${KNOWLEDGE_DIR}. Add some .md/.txt files first.`,
    );
  }
  const files = entries.filter((f) => /\.(md|markdown|txt)$/i.test(f)).sort();
  const out: { filename: string; content: string }[] = [];
  for (const filename of files) {
    const content = await fs.readFile(path.join(KNOWLEDGE_DIR, filename), "utf8");
    if (content.trim()) out.push({ filename, content });
  }
  return out;
}

/**
 * Run the full ingestion pipeline and write data/index.json.
 * `log` is an optional callback so the CLI can stream progress.
 */
export async function runIngestion(log: (msg: string) => void = () => {}): Promise<IngestStats> {
  const cfg = getConfig();
  log(`Embedding provider: ${cfg.embeddingProvider} (${cfg.embeddingModel})`);

  const docs = await readKnowledgeFiles();
  if (docs.length === 0) {
    throw new Error("No knowledge documents found to ingest.");
  }
  log(`Found ${docs.length} document(s).`);

  // 1. Chunk every document.
  const pending: Omit<Chunk, "embedding">[] = [];
  for (const doc of docs) {
    const title = extractTitle(doc.content, doc.filename);
    const rawChunks = chunkDocument(doc.content);
    for (const rc of rawChunks) {
      pending.push({
        id: `${doc.filename}#${rc.index}`,
        source: doc.filename,
        title,
        index: rc.index,
        text: rc.text,
      });
    }
    log(`  ${doc.filename}: ${rawChunks.length} chunk(s)`);
  }

  // 2. Embed in batches (one network round-trip per batch for OpenAI).
  log(`Embedding ${pending.length} chunk(s)...`);
  const BATCH = 64;
  const chunks: Chunk[] = [];
  for (let i = 0; i < pending.length; i += BATCH) {
    const slice = pending.slice(i, i + BATCH);
    const vectors = await embedBatch(slice.map((c) => c.text));
    slice.forEach((c, j) => chunks.push({ ...c, embedding: vectors[j] }));
    log(`  embedded ${Math.min(i + BATCH, pending.length)}/${pending.length}`);
  }

  const dimensions = chunks[0]?.embedding.length ?? embeddingDimensions();

  // 3. Write the index.
  const index: VectorIndex = {
    builtAt: new Date().toISOString(),
    embeddingProvider: cfg.embeddingProvider,
    embeddingModel: cfg.embeddingModel,
    dimensions,
    chunks,
  };

  await fs.mkdir(path.dirname(INDEX_PATH), { recursive: true });
  await fs.writeFile(INDEX_PATH, JSON.stringify(index), "utf8");
  log(`Wrote ${chunks.length} chunk(s) to ${INDEX_PATH}`);

  return {
    documents: docs.length,
    chunks: chunks.length,
    dimensions,
    embeddingProvider: cfg.embeddingProvider,
    embeddingModel: cfg.embeddingModel,
    indexPath: INDEX_PATH,
  };
}
