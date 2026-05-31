/**
 * Document chunking.
 *
 * Strategy: split on markdown headings first (so each chunk stays
 * topically coherent), then pack paragraphs into chunks bounded by a target
 * character budget with a small overlap. Overlap reduces the chance that an
 * answer spans a chunk boundary and gets cut off from its context.
 *
 * These knobs (TARGET, OVERLAP) are the single most impactful retrieval-quality
 * lever in a RAG system — see EVALS.md for how we'd tune them empirically.
 */

const TARGET_CHARS = 900; // ~225 tokens; small enough to be precise, large enough to be self-contained
const OVERLAP_CHARS = 150;

export interface RawChunk {
  text: string;
  index: number;
}

/** Extract a human title from the first markdown H1, else fall back to filename. */
export function extractTitle(markdown: string, filename: string): string {
  const m = markdown.match(/^#\s+(.+)$/m);
  if (m) return m[1].trim();
  return filename.replace(/\.(md|markdown|txt)$/i, "").replace(/[-_]/g, " ");
}

/** Normalize whitespace without collapsing intentional paragraph breaks. */
function normalize(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
}

/**
 * Split text into overlapping chunks. Splits on blank lines (paragraphs) and
 * packs them greedily up to TARGET_CHARS, carrying OVERLAP_CHARS of trailing
 * context into the next chunk.
 */
export function chunkDocument(markdown: string): RawChunk[] {
  const text = normalize(markdown);
  if (!text) return [];

  // Split into paragraph-ish units. Headings start a new unit too.
  const units = text
    .split(/\n{2,}/)
    .map((u) => u.trim())
    .filter(Boolean);

  const chunks: RawChunk[] = [];
  let buffer = "";

  const flush = () => {
    const trimmed = buffer.trim();
    if (trimmed) {
      chunks.push({ text: trimmed, index: chunks.length });
    }
  };

  for (const unit of units) {
    // If a single unit is larger than the target, hard-split it by sentence.
    if (unit.length > TARGET_CHARS) {
      if (buffer) {
        flush();
        buffer = "";
      }
      for (const piece of splitLong(unit)) {
        chunks.push({ text: piece, index: chunks.length });
      }
      continue;
    }

    if (buffer.length + unit.length + 2 > TARGET_CHARS && buffer) {
      flush();
      // Start next buffer with an overlap tail from the previous chunk.
      const tail = buffer.slice(Math.max(0, buffer.length - OVERLAP_CHARS));
      buffer = `${tail}\n\n${unit}`;
    } else {
      buffer = buffer ? `${buffer}\n\n${unit}` : unit;
    }
  }
  flush();

  // Re-index sequentially (splitLong may have appended out of order otherwise).
  return chunks.map((c, i) => ({ text: c.text, index: i }));
}

/** Hard-split an oversized unit by sentence boundaries, respecting the budget. */
function splitLong(unit: string): string[] {
  const sentences = unit.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  let buf = "";
  for (const s of sentences) {
    if (buf.length + s.length + 1 > TARGET_CHARS && buf) {
      out.push(buf.trim());
      buf = buf.slice(Math.max(0, buf.length - OVERLAP_CHARS));
    }
    buf = buf ? `${buf} ${s}` : s;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}
