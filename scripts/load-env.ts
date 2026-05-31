/**
 * Minimal .env loader for the CLI scripts (no dependency on dotenv).
 * Loads .env then .env.local (the latter overrides). Next.js loads these
 * automatically for the web app; the standalone scripts need to do it manually.
 */

import { readFileSync } from "fs";
import path from "path";

function parseAndApply(file: string) {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    return;
  }
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    // Strip surrounding quotes.
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    // Existing process env wins (lets you override per-invocation).
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

export function loadEnv() {
  const cwd = process.cwd();
  parseAndApply(path.join(cwd, ".env"));
  // .env.local overrides .env — apply by temporarily clearing then reapplying.
  const localPath = path.join(cwd, ".env.local");
  try {
    const raw = readFileSync(localPath, "utf8");
    for (const line of raw.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val; // .env.local always wins
    }
  } catch {
    /* no .env.local — fine */
  }
}
