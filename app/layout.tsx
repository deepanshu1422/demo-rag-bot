import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const title = "Grounded RAG — Retrieval-Augmented Q&A with Citations";
const description =
  "A production-grade retrieval-augmented generation demo: document ingestion, embeddings, cosine vector search, and grounded LLM answers with inline source citations — plus a retrieval-eval harness (Hit@k, MRR).";

// Inline SVG favicon (a chat node / retrieval mark) — no binary asset needed,
// keeps the repo clean and renders crisply in tabs.
const favicon =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#7c3aed"/>
      </linearGradient></defs>
      <rect width="32" height="32" rx="8" fill="url(#g)"/>
      <circle cx="11" cy="12" r="2.4" fill="#fff"/>
      <circle cx="21" cy="11" r="2.4" fill="#fff" opacity="0.85"/>
      <circle cx="16" cy="21" r="2.4" fill="#fff" opacity="0.7"/>
      <path d="M11 12 L21 11 M11 12 L16 21 M21 11 L16 21" stroke="#fff" stroke-width="1.3" opacity="0.55"/>
    </svg>`,
  );

export const metadata: Metadata = {
  title,
  description,
  applicationName: "Grounded RAG",
  icons: { icon: favicon },
  openGraph: {
    title,
    description,
    type: "website",
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
