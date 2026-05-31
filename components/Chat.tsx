"use client";

/**
 * Chat UI.
 *
 * Renders a transcript of user/assistant turns. For each assistant turn it shows
 * the streamed answer AND the source chunks that were retrieved to ground it —
 * which is the whole point of a RAG demo: you can see *why* the model said what
 * it said. Citations like [1] in the answer map to the numbered sources panel.
 *
 * Streaming is consumed as newline-delimited JSON frames from /api/chat.
 */

import { useCallback, useEffect, useRef, useState } from "react";

interface Citation {
  id: string;
  source: string;
  title: string;
  index: number;
  score: number;
  snippet: string;
}

interface Turn {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  pending?: boolean;
  error?: string;
}

const SAMPLE_QUESTIONS = [
  "How do I reset my password?",
  "What is the refund window and how long does processing take?",
  "How do I invite a teammate and set their role?",
  "Which plan includes SSO?",
];

export default function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    transcriptRef.current?.scrollTo({
      top: transcriptRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [turns]);

  const send = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || busy) return;
      setBusy(true);
      setInput("");

      setTurns((prev) => [
        ...prev,
        { role: "user", content: q },
        { role: "assistant", content: "", pending: true },
      ]);

      const assistantIdx = (i: Turn[]) => i.length - 1;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: q }),
        });

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          setTurns((prev) => {
            const next = [...prev];
            next[assistantIdx(next)] = {
              role: "assistant",
              content: "",
              pending: false,
              error: data.error || `Request failed (${res.status}).`,
            };
            return next;
          });
          return;
        }

        // Parse newline-delimited JSON frames as they stream in.
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const apply = (frame: any) => {
          setTurns((prev) => {
            const next = [...prev];
            const i = assistantIdx(next);
            const cur = next[i];
            if (frame.type === "meta") {
              next[i] = { ...cur, citations: frame.citations, pending: true };
            } else if (frame.type === "delta") {
              next[i] = { ...cur, content: cur.content + frame.text, pending: true };
            } else if (frame.type === "done") {
              next[i] = { ...cur, pending: false };
            } else if (frame.type === "error") {
              next[i] = { ...cur, pending: false, error: frame.message };
            }
            return next;
          });
        };

        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (line) {
              try {
                apply(JSON.parse(line));
              } catch {
                /* ignore partial/garbage line */
              }
            }
          }
        }
        setTurns((prev) => {
          const next = [...prev];
          const i = assistantIdx(next);
          next[i] = { ...next[i], pending: false };
          return next;
        });
      } catch (err) {
        setTurns((prev) => {
          const next = [...prev];
          const i = next.length - 1;
          next[i] = {
            role: "assistant",
            content: "",
            pending: false,
            error:
              err instanceof Error ? err.message : "Network error. Try again.",
          };
          return next;
        });
      } finally {
        setBusy(false);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    },
    [busy],
  );

  const hasTurns = turns.length > 0;

  return (
    <div className="flex h-full w-full flex-col">
      {/* Transcript */}
      <div
        ref={transcriptRef}
        className="scroll-thin flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6"
      >
        {!hasTurns && <EmptyState onPick={send} />}

        {turns.map((turn, i) =>
          turn.role === "user" ? (
            <div key={i} className="flex animate-rise justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-violet-600 to-violet-700 px-4 py-2.5 text-sm leading-relaxed text-white shadow-[0_6px_20px_-8px_rgba(124,58,237,0.6)]">
                {turn.content}
              </div>
            </div>
          ) : (
            <div key={i} className="flex animate-rise justify-start">
              <div className="flex w-full max-w-full gap-2.5 sm:gap-3">
                <Avatar />
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="rounded-2xl rounded-tl-md border border-white/10 bg-white/[0.03] px-4 py-3 text-sm leading-relaxed text-zinc-100 shadow-sm">
                    {turn.error ? (
                      <span className="inline-flex items-start gap-2 text-rose-300">
                        <WarnIcon />
                        <span>{turn.error}</span>
                      </span>
                    ) : turn.content ? (
                      <span
                        className={`whitespace-pre-wrap break-words ${
                          turn.pending ? "stream-caret" : ""
                        }`}
                      >
                        {renderWithCitations(turn.content)}
                      </span>
                    ) : turn.pending ? (
                      <Thinking />
                    ) : (
                      <span className="text-zinc-500">No answer produced.</span>
                    )}
                  </div>

                  {turn.citations && turn.citations.length > 0 && (
                    <Sources citations={turn.citations} />
                  )}
                </div>
              </div>
            </div>
          ),
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-white/10 bg-zinc-950/60 px-4 py-3.5 sm:px-6 sm:py-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="group flex items-end gap-2 rounded-2xl border border-white/10 bg-zinc-900/70 p-1.5 pl-3 transition-colors focus-within:border-accent/50 focus-within:bg-zinc-900 focus-within:shadow-glow"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder="Ask about onboarding, billing, or your account…"
            disabled={busy}
            className="max-h-32 flex-1 resize-none self-center bg-transparent py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-violet-600 text-white shadow-[0_4px_14px_-4px_rgba(124,58,237,0.7)] transition-all hover:from-violet-400 hover:to-violet-500 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {busy ? <Spinner /> : <SendIcon />}
          </button>
        </form>
        <p className="mt-2 text-center text-[11px] text-zinc-600">
          Retrieval-augmented · every answer cites the source chunks shown below
          it · <kbd className="font-mono text-[10px] text-zinc-500">Enter</kbd>{" "}
          to send
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state                                                        */
/* ------------------------------------------------------------------ */

function EmptyState({ onPick }: { onPick: (q: string) => void }) {
  return (
    <div className="animate-fade flex flex-col items-center px-1 pt-4 text-center sm:pt-8">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-violet-600/10 ring-1 ring-accent/30">
        <svg viewBox="0 0 24 24" className="h-6 w-6 text-accent-bright" fill="none">
          <path
            d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <h2 className="mt-4 text-base font-semibold text-zinc-100">
        Ask the knowledge base anything
      </h2>
      <p className="mt-1.5 max-w-sm text-sm text-zinc-500">
        Answers are grounded in the ingested docs and cite their exact sources.
        Try one of these to start:
      </p>
      <div className="mt-5 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
        {SAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            onClick={() => onPick(q)}
            className="group flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3 text-left text-sm text-zinc-300 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:bg-white/[0.05] hover:text-zinc-100"
          >
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent-bright transition-colors group-hover:bg-accent/20">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
                <path
                  d="M9 18l6-6-6-6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="leading-snug">{q}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sources panel                                                      */
/* ------------------------------------------------------------------ */

function Sources({ citations }: { citations: Citation[] }) {
  const [open, setOpen] = useState(true);
  const top = citations[0]?.score ?? 0;
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-zinc-900/40">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
      >
        <span className="flex items-center gap-2 text-xs font-medium text-zinc-300">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-accent-bright" fill="none">
            <path
              d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {citations.length} grounded source
          {citations.length > 1 ? "s" : ""}
          <span className="rounded-full bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
            top sim {top.toFixed(2)}
          </span>
        </span>
        <svg
          viewBox="0 0 24 24"
          className={`h-4 w-4 text-zinc-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          fill="none"
        >
          <path
            d="M6 9l6 6 6-6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        <ol className="space-y-2 border-t border-white/[0.06] p-2.5">
          {citations.map((c, i) => (
            <li
              key={c.id}
              className="rounded-lg border border-white/[0.07] bg-zinc-950/60 p-3 text-xs transition-colors hover:border-white/15"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 font-medium text-zinc-200">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-accent/15 font-mono text-[9px] text-accent-bright ring-1 ring-accent/30">
                    {i + 1}
                  </span>
                  <span className="truncate">{c.title}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                  {c.source}
                </span>
              </div>

              {/* Retrieval score bar — makes the relevance signal tangible. */}
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-sky-400"
                    style={{
                      width: `${Math.max(4, Math.min(100, c.score * 100))}%`,
                    }}
                  />
                </div>
                <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                  {c.score.toFixed(3)}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-zinc-600">
                  chunk {c.index}
                </span>
              </div>

              <p className="mt-2 leading-snug text-zinc-500">{c.snippet}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Renderers & icons                                                  */
/* ------------------------------------------------------------------ */

/** Highlights inline [n] citation markers in the answer text. */
function renderWithCitations(text: string) {
  const parts = text.split(/(\[\d+\])/g);
  return parts.map((part, i) => {
    if (/^\[\d+\]$/.test(part)) {
      return (
        <sup
          key={i}
          className="mx-0.5 inline-flex -translate-y-px items-center rounded bg-accent/15 px-1 font-mono text-[10px] font-semibold text-accent-bright ring-1 ring-accent/25"
        >
          {part.replace(/[[\]]/g, "")}
        </sup>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function Avatar() {
  return (
    <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-violet-700 ring-1 ring-white/15">
      <svg viewBox="0 0 32 32" className="h-4 w-4">
        <circle cx="11" cy="12" r="2.4" fill="#fff" />
        <circle cx="21" cy="11" r="2.4" fill="#fff" fillOpacity="0.85" />
        <circle cx="16" cy="21" r="2.4" fill="#fff" fillOpacity="0.7" />
        <path
          d="M11 12 L21 11 M11 12 L16 21 M21 11 L16 21"
          stroke="#fff"
          strokeWidth="1.3"
          strokeOpacity="0.55"
        />
      </svg>
    </span>
  );
}

function Thinking() {
  return (
    <span className="inline-flex items-center gap-2 text-zinc-500">
      <span className="flex gap-1">
        {[0, 1, 2].map((d) => (
          <span
            key={d}
            className="h-1.5 w-1.5 rounded-full bg-accent-bright"
            style={{
              animation: "bounce-dot 1.2s infinite",
              animationDelay: `${d * 0.16}s`,
            }}
          />
        ))}
      </span>
      <span className="text-xs">Retrieving &amp; grounding…</span>
    </span>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 animate-spin" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
      <path
        d="M7 11L12 6l5 5M12 6v12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none">
      <path
        d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
