/**
 * Retrieval evaluation harness:  npm run eval
 *
 * This is the piece that signals real RAG experience. A chatbot is easy; knowing
 * whether your RETRIEVAL is any good is the hard part. This script measures
 * retrieval quality against a small labeled golden set using standard IR metrics:
 *
 *   - Hit@k        : did the expected source appear in the top-k? (recall proxy)
 *   - MRR          : mean reciprocal rank of the first relevant chunk
 *   - Precision@k  : fraction of top-k that came from an expected source
 *
 * Retrieval is evaluated in isolation from generation on purpose — if retrieval
 * is broken, no prompt engineering on the LLM side can fix the answer. See
 * EVALS.md for the full methodology and how this scales to production.
 */

import { loadEnv } from "./load-env";
loadEnv();

import { loadIndex, retrieve } from "../lib/retrieval";

/**
 * Golden set: question → the source document(s) that should be retrieved.
 * In production this is a versioned dataset (often 50–200 items) curated from
 * real user queries + SME labels. Here it's seeded against the sample docs.
 */
interface GoldenCase {
  question: string;
  expectedSources: string[];
}

const GOLDEN_SET: GoldenCase[] = [
  { question: "How do I reset my password?", expectedSources: ["account-faq.md"] },
  { question: "What is the refund window?", expectedSources: ["billing-policy.md"] },
  { question: "How long does refund processing take?", expectedSources: ["billing-policy.md"] },
  { question: "How do I invite a teammate to my workspace?", expectedSources: ["onboarding-guide.md"] },
  { question: "What plans include SSO?", expectedSources: ["billing-policy.md"] },
  { question: "Where do I configure API keys?", expectedSources: ["onboarding-guide.md"] },
  { question: "Can I export my data?", expectedSources: ["account-faq.md"] },
  { question: "What happens when my trial ends?", expectedSources: ["billing-policy.md"] },
];

const K = 4;

async function main() {
  const index = await loadIndex();
  if (!index) {
    console.error("✗ No index found. Run `npm run ingest` first.");
    process.exit(1);
  }

  console.log(`Evaluating retrieval over ${GOLDEN_SET.length} queries (k=${K})`);
  console.log(`Index: ${index.chunks.length} chunks, ${index.embeddingProvider}/${index.embeddingModel}\n`);

  let hits = 0;
  let reciprocalRankSum = 0;
  let precisionSum = 0;
  const rows: Record<string, string>[] = [];

  for (const testCase of GOLDEN_SET) {
    const { results } = await retrieve(testCase.question, index, { topK: K, minScore: 0 });
    const topSources = results.map((r) => r.source);

    // Hit@k: any expected source present in top-k.
    const hit = topSources.some((s) => testCase.expectedSources.includes(s));
    if (hit) hits++;

    // Reciprocal rank: 1/(rank of first relevant), else 0.
    const firstRelevantRank = topSources.findIndex((s) =>
      testCase.expectedSources.includes(s),
    );
    const rr = firstRelevantRank === -1 ? 0 : 1 / (firstRelevantRank + 1);
    reciprocalRankSum += rr;

    // Precision@k: fraction of top-k from an expected source.
    const relevantCount = topSources.filter((s) =>
      testCase.expectedSources.includes(s),
    ).length;
    precisionSum += relevantCount / Math.max(1, topSources.length);

    rows.push({
      question: testCase.question.slice(0, 38),
      hit: hit ? "✓" : "✗",
      rank: firstRelevantRank === -1 ? "-" : String(firstRelevantRank + 1),
      top1: topSources[0] ?? "-",
      score: results[0]?.score.toFixed(3) ?? "-",
    });
  }

  const n = GOLDEN_SET.length;
  console.table(rows);
  console.log("\nAggregate metrics:");
  console.table({
    [`Hit@${K}`]: (hits / n).toFixed(3),
    MRR: (reciprocalRankSum / n).toFixed(3),
    [`Precision@${K}`]: (precisionSum / n).toFixed(3),
  });

  if (index.embeddingProvider === "local") {
    console.log(
      "\nℹ Scores reflect the LOCAL hashing embedder. Real embeddings\n" +
        "  (OPENAI_API_KEY + EMBEDDING_PROVIDER=openai) typically lift Hit@k\n" +
        "  and MRR substantially. Re-run `npm run ingest && npm run eval` to compare.",
    );
  }
}

main().catch((err) => {
  console.error("Eval failed:", err);
  process.exit(1);
});
