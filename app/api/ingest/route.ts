/**
 * POST /api/ingest
 *
 * Rebuilds the vector index from knowledge/*.{md,txt} and clears the retrieval
 * cache so the next chat request picks it up. Useful for the demo UI's
 * "Rebuild index" button and for environments where you can't run the CLI.
 */

import { runIngestion } from "@/lib/ingest";
import { clearIndexCache } from "@/lib/retrieval";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const stats = await runIngestion();
    clearIndexCache();
    return Response.json({ ok: true, stats });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Ingestion failed." },
      { status: 500 },
    );
  }
}

/** GET reports whether an index exists (used by the UI on load). */
export async function GET() {
  const { loadIndex } = await import("@/lib/retrieval");
  const index = await loadIndex();
  if (!index) return Response.json({ exists: false });
  return Response.json({
    exists: true,
    builtAt: index.builtAt,
    chunks: index.chunks.length,
    embeddingProvider: index.embeddingProvider,
    embeddingModel: index.embeddingModel,
    dimensions: index.dimensions,
  });
}
