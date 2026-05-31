/**
 * CLI ingestion entrypoint:  npm run ingest
 *
 * Reads knowledge/*.{md,txt}, chunks + embeds them, and writes data/index.json.
 * Loads .env / .env.local first so the embedding provider is configured.
 */

import { loadEnv } from "./load-env";
loadEnv();

import { runIngestion } from "../lib/ingest";

async function main() {
  const start = Date.now();
  console.log("→ Building vector index...\n");
  try {
    const stats = await runIngestion((m) => console.log(m));
    const secs = ((Date.now() - start) / 1000).toFixed(1);
    console.log("\n✓ Ingestion complete");
    console.table({
      documents: stats.documents,
      chunks: stats.chunks,
      dimensions: stats.dimensions,
      provider: stats.embeddingProvider,
      model: stats.embeddingModel,
      seconds: secs,
    });
    if (stats.embeddingProvider === "local") {
      console.log(
        "\nℹ Using the local hashing embedder (no API key set). For higher\n" +
          "  retrieval quality, set OPENAI_API_KEY and EMBEDDING_PROVIDER=openai,\n" +
          "  then re-run `npm run ingest`.",
      );
    }
  } catch (err) {
    console.error("\n✗ Ingestion failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

main();
