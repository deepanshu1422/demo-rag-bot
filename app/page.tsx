import Chat from "@/components/Chat";
import { getConfig } from "@/lib/env";
import { loadIndex } from "@/lib/retrieval";

export const dynamic = "force-dynamic";

/**
 * Home page. Server component: it reads config + index status on the server so
 * the header can show the live provider/index state without a client round-trip.
 */
export default async function Home() {
  const cfg = getConfig();
  const index = await loadIndex();

  // "Demo mode" = running publicly with no LLM key. Retrieval + citations work
  // (local embedder), but written answer generation is disabled. The banner
  // tells visitors this is intentional and how to unlock full quality.
  const demoMode = !cfg.llmReady;

  // Distinct sources in the index (for the hero stat).
  const sourceCount = index
    ? new Set(index.chunks.map((c) => c.source)).size
    : 0;

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Decorative grid texture, masked at the top. */}
      <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-[420px]" />

      <Header cfg={cfg} index={index} />

      {/* Status banners — concise, color-coded, never noisy. */}
      {!index && (
        <Banner tone="amber">
          <strong className="font-semibold">No index found.</strong> Run{" "}
          <Code tone="amber">npm run ingest</Code> to build the vector index,
          then refresh.
        </Banner>
      )}
      {index && demoMode && (
        <Banner tone="accent">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-bright opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-bright" />
            </span>
            Live demo mode
          </span>{" "}
          — retrieval &amp; citations run on a local embedder (no API key). Add{" "}
          <Code tone="accent">OPENAI_API_KEY</Code> or{" "}
          <Code tone="accent">ANTHROPIC_API_KEY</Code> for full-quality written
          answers.
        </Banner>
      )}

      <main className="relative z-10 flex flex-1 flex-col">
        {/* Hero — explains what this is to a first-time visitor. */}
        <section className="mx-auto w-full max-w-3xl px-5 pt-10 pb-6 sm:pt-14 sm:pb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] font-medium text-zinc-400 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Production RAG pattern · evaluated &amp; cited
          </div>
          <h1 className="mt-5 text-balance text-3xl font-semibold tracking-tight text-zinc-50 sm:text-[2.6rem] sm:leading-[1.05]">
            Answers you can{" "}
            <span className="bg-gradient-to-r from-accent-bright via-violet-400 to-sky-400 bg-clip-text text-transparent">
              trace to the source
            </span>
            .
          </h1>
          <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-zinc-400 sm:text-base">
            A retrieval-augmented assistant grounded in a real knowledge base.
            Every reply embeds your question, runs a cosine vector search, and
            cites the exact chunks it used — so you can verify the answer, not
            just trust it.
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5 text-xs">
            <Stat value={`${index?.chunks.length ?? 0}`} label="indexed chunks" />
            <Stat value={`${sourceCount}`} label="source docs" />
            <Stat
              value={`${index?.dimensions ?? 256}d`}
              label="embeddings"
            />
            <Stat value="Hit@k · MRR" label="eval harness" />
          </div>
        </section>

        {/* How it works — honest pipeline so visitors see this is real RAG. */}
        <section className="mx-auto w-full max-w-3xl px-5 pb-5">
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 backdrop-blur-sm sm:p-5">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              The pipeline
            </p>
            <ol className="grid gap-2.5 sm:grid-cols-4">
              <Step n="1" title="Embed" label="Your question becomes a vector" />
              <Step n="2" title="Search" label="Cosine-rank the knowledge base" />
              <Step n="3" title="Ground" title2 label="Top chunks feed the model" />
              <Step n="4" title="Cite" label="Answer references its sources" />
            </ol>
          </div>
        </section>

        {/* Chat surface. */}
        <section className="mx-auto w-full max-w-3xl flex-1 px-5 pb-8">
          <div className="flex h-[clamp(28rem,68vh,42rem)] flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/40 shadow-card backdrop-blur-xl">
            <Chat />
          </div>
        </section>
      </main>

      <Footer cfg={cfg} index={index} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function Header({
  cfg,
  index,
}: {
  cfg: ReturnType<typeof getConfig>;
  index: Awaited<ReturnType<typeof loadIndex>>;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-zinc-950/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <Logo />
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-zinc-50">
                Grounded&nbsp;RAG
              </h1>
              <span className="hidden rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] text-zinc-400 sm:inline">
                v1
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Retrieval-augmented Q&amp;A with citations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <Badge
            ok={cfg.llmReady}
            label={cfg.llmReady ? `LLM · ${cfg.llmProvider}` : "LLM · demo"}
          />
          <Badge
            ok={!!index}
            label={index ? `${index.chunks.length} chunks` : "no index"}
            className="hidden xs:inline-flex"
          />
          <Badge
            neutral
            label={`embed · ${cfg.embeddingProvider}`}
            className="hidden sm:inline-flex"
          />
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

function Footer({
  cfg,
  index,
}: {
  cfg: ReturnType<typeof getConfig>;
  index: Awaited<ReturnType<typeof loadIndex>>;
}) {
  return (
    <footer className="relative z-10 border-t border-white/10 bg-zinc-950/60">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-5 py-5 text-[11px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Logo small />
          <span className="font-medium text-zinc-400">Grounded RAG</span>
          <span className="text-zinc-700">·</span>
          <span>Next.js · TypeScript · cosine retrieval · provider-agnostic</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px]">
          <span className="text-zinc-600">
            {cfg.embeddingModel} · top-k {cfg.topK}
          </span>
          {index && (
            <span className="text-zinc-600">
              built {new Date(index.builtAt).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

function Logo({ small }: { small?: boolean }) {
  const size = small ? "h-5 w-5" : "h-8 w-8";
  return (
    <span
      className={`inline-flex ${size} shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-violet-700 shadow-[0_4px_14px_-4px_rgba(124,58,237,0.6)] ring-1 ring-white/15`}
      aria-hidden
    >
      <svg
        viewBox="0 0 32 32"
        className={small ? "h-3 w-3" : "h-4.5 w-4.5"}
        width={small ? 12 : 18}
        height={small ? 12 : 18}
      >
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

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-1.5">
      <span className="font-mono text-sm font-semibold text-zinc-100">
        {value}
      </span>
      <span className="text-[11px] text-zinc-500">{label}</span>
    </div>
  );
}

function Step({
  n,
  title,
  label,
  title2,
}: {
  n: string;
  title: string;
  label: string;
  title2?: boolean;
}) {
  return (
    <li className="group relative rounded-xl border border-white/10 bg-zinc-900/40 p-3 transition-colors hover:border-accent/40 hover:bg-zinc-900/70">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-accent/15 font-mono text-[10px] font-semibold text-accent-bright ring-1 ring-accent/30">
          {n}
        </span>
        <span className="text-xs font-semibold text-zinc-200">{title}</span>
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-zinc-500">{label}</p>
    </li>
  );
}

function Banner({
  tone,
  children,
}: {
  tone: "amber" | "accent";
  children: React.ReactNode;
}) {
  const cls =
    tone === "amber"
      ? "border-amber-500/20 bg-amber-500/[0.07] text-amber-200"
      : "border-accent/20 bg-accent/[0.07] text-violet-200";
  return (
    <div className={`relative z-20 border-b ${cls}`}>
      <div className="mx-auto max-w-3xl px-5 py-2 text-center text-[12px] leading-relaxed">
        {children}
      </div>
    </div>
  );
}

function Code({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "amber" | "accent";
}) {
  const cls =
    tone === "amber"
      ? "bg-amber-500/15 text-amber-100"
      : "bg-accent/20 text-violet-100";
  return (
    <code className={`rounded px-1 py-0.5 font-mono text-[11px] ${cls}`}>
      {children}
    </code>
  );
}

function Badge({
  ok,
  label,
  neutral,
  className = "",
}: {
  ok?: boolean;
  label: string;
  neutral?: boolean;
  className?: string;
}) {
  const color = neutral
    ? "bg-white/[0.04] text-zinc-400 border-white/10"
    : ok
      ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
      : "bg-accent/10 text-violet-300 border-accent/25";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] ${color} ${className}`}
    >
      {!neutral && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            ok ? "bg-emerald-400" : "bg-accent-bright"
          }`}
        />
      )}
      {label}
    </span>
  );
}
