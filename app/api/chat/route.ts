/**
 * POST /api/chat
 *
 * Body: { message: string }
 *
 * Pipeline: validate → load index → retrieve top-k → stream grounded answer.
 *
 * Response is a streaming NDJSON-over-SSE-style body. We emit:
 *   1. one `meta` frame carrying the citations (so the UI can render sources
 *      immediately, before the answer finishes), then
 *   2. many `delta` frames carrying answer tokens, then
 *   3. one `done` frame.
 * Each frame is a single JSON object on its own line (newline-delimited JSON),
 * which is trivial for the client to parse incrementally.
 *
 * Error handling: every failure mode returns a structured, user-friendly
 * message rather than a stack trace — missing index, missing API key, or an
 * upstream provider error all degrade gracefully.
 */

import { NextRequest } from "next/server";
import { getConfig } from "@/lib/env";
import { loadIndex, retrieve } from "@/lib/retrieval";
import { streamGroundedAnswer } from "@/lib/llm";
import type { Citation } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function frame(obj: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(obj) + "\n");
}

export async function POST(req: NextRequest) {
  const cfg = getConfig();

  // ── Validate input ─────────────────────────────────────────────────────────
  let message: string;
  try {
    const body = await req.json();
    message = typeof body?.message === "string" ? body.message.trim() : "";
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (!message) {
    return Response.json({ error: "Message is required." }, { status: 400 });
  }
  if (message.length > 2000) {
    return Response.json(
      { error: "Message is too long (2000 char max)." },
      { status: 400 },
    );
  }

  // ── Index must exist ───────────────────────────────────────────────────────
  const index = await loadIndex();
  if (!index) {
    return Response.json(
      {
        error:
          "Knowledge index not found. Run `npm run ingest` to build it, then try again.",
      },
      { status: 503 },
    );
  }

  // ── Retrieve ───────────────────────────────────────────────────────────────
  let citations: Citation[] = [];
  let retrieved;
  try {
    const r = await retrieve(message, index);
    retrieved = r;
    citations = r.results.map((c) => ({
      id: c.id,
      source: c.source,
      title: c.title,
      index: c.index,
      score: c.score,
      snippet: c.text.length > 240 ? c.text.slice(0, 240) + "…" : c.text,
    }));
  } catch (err) {
    return Response.json(
      {
        error:
          "Retrieval failed: " +
          (err instanceof Error ? err.message : "unknown error") +
          (cfg.embeddingProvider === "openai"
            ? " (check OPENAI_API_KEY)"
            : ""),
      },
      { status: 500 },
    );
  }

  // ── Graceful degradation: no LLM key ───────────────────────────────────────
  // We still return the retrieved citations so the demo is useful, plus a clear
  // message explaining how to enable answer generation.
  if (!cfg.llmReady) {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(frame({ type: "meta", citations }));
        const msg =
          `**No LLM API key configured**, so I can't generate a written answer — ` +
          `but retrieval is working. The ${citations.length} most relevant ` +
          `passage(s) are shown below as sources.\n\n` +
          `To enable grounded answers, add \`ANTHROPIC_API_KEY\` or \`OPENAI_API_KEY\` ` +
          `to \`.env.local\` and restart.`;
        controller.enqueue(frame({ type: "delta", text: msg }));
        controller.enqueue(frame({ type: "done", degraded: true }));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8" },
    });
  }

  // ── Stream the grounded answer ─────────────────────────────────────────────
  const stream = new ReadableStream({
    async start(controller) {
      // Send citations first so the UI can render sources immediately.
      controller.enqueue(frame({ type: "meta", citations }));
      try {
        for await (const delta of streamGroundedAnswer(message, retrieved.results)) {
          controller.enqueue(frame({ type: "delta", text: delta }));
        }
        controller.enqueue(frame({ type: "done", degraded: false }));
      } catch (err) {
        // Mid-stream provider failure — surface it as a delta so the user sees
        // a readable message instead of a broken stream.
        const msg =
          err instanceof Error ? err.message : "The model request failed.";
        controller.enqueue(
          frame({ type: "error", message: `Answer generation failed: ${msg}` }),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
