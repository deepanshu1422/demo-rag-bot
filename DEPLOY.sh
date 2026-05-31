#!/usr/bin/env bash
#
# DEPLOY.sh — one command to ship this RAG demo live on Vercel.
#
# What it does:
#   1. Verifies the toolchain (Node, npm).
#   2. Installs deps, builds the vector index, and runs the full gate
#      (typecheck → ingest → eval → build). If any step fails, it stops —
#      you never deploy a broken demo.
#   3. Deploys to Vercel (preview by default; production with `--prod`).
#
# Usage:
#   ./DEPLOY.sh            # verify + deploy a PREVIEW url
#   ./DEPLOY.sh --prod     # verify + deploy to PRODUCTION
#   ./DEPLOY.sh --verify   # run the gate only, no deploy
#
# Live-demo note: this deploys in DEMO MODE with no API key — retrieval and
# citations are live via the local embedder, answer generation shows a friendly
# "add a key" message. To enable full-quality answers, add OPENAI_API_KEY (and/or
# ANTHROPIC_API_KEY) in the Vercel dashboard, then redeploy.

set -euo pipefail

# Always run from this script's directory.
cd "$(dirname "$0")"

green() { printf "\033[0;32m%s\033[0m\n" "$1"; }
blue()  { printf "\033[0;34m%s\033[0m\n" "$1"; }
red()   { printf "\033[0;31m%s\033[0m\n" "$1"; }

MODE="preview"
case "${1:-}" in
  --prod|--production) MODE="production" ;;
  --verify)            MODE="verify" ;;
  "")                  MODE="preview" ;;
  *) red "Unknown argument: $1"; echo "Use: --prod | --verify | (none)"; exit 1 ;;
esac

# ── 1. Toolchain check ───────────────────────────────────────────────────────
blue "==> Checking toolchain"
command -v node >/dev/null || { red "Node.js not found. Install Node 18+."; exit 1; }
command -v npm  >/dev/null || { red "npm not found.";                       exit 1; }
green "    node $(node -v), npm $(npm -v)"

# ── 2. Install + verify gate ─────────────────────────────────────────────────
blue "==> Installing dependencies"
if [ -f package-lock.json ]; then npm ci || npm install; else npm install; fi

blue "==> Building vector index (npm run ingest)"
npm run ingest

blue "==> Typecheck (tsc --noEmit)"
npm run typecheck

blue "==> Retrieval evals (npm run eval)"
npm run eval

blue "==> Production build (npm run build)"
npm run build

green "==> All checks passed."

if [ "$MODE" = "verify" ]; then
  green "Verify-only mode: skipping deploy."
  exit 0
fi

# ── 3. Deploy ────────────────────────────────────────────────────────────────
if ! command -v vercel >/dev/null; then
  blue "==> Vercel CLI not found; using npx vercel"
  VERCEL="npx --yes vercel"
else
  VERCEL="vercel"
fi

if [ "$MODE" = "production" ]; then
  blue "==> Deploying to PRODUCTION"
  $VERCEL --prod
else
  blue "==> Deploying a PREVIEW"
  $VERCEL
fi

green "==> Done. Open the printed URL and share it as your live demo."
