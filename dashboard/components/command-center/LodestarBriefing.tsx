"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";

export interface LodestarBriefingProps {
  /** PI identifier for the portfolio SSE endpoint */
  piName: string | null;
  /** Headline built server-side from PI state, e.g. "PI 26.3 is at risk — 2 critical findings need attention." */
  headline: string;
  /** Portion of the headline to render in gold (must be a substring of headline) */
  headlineAccent?: string;
}

interface StreamState {
  narrative: string;
  version: string;
  status: "idle" | "streaming" | "complete" | "error";
  error: string | null;
  updatedAt: number | null;
}

/**
 * Lodestar AI portfolio briefing — the navy hero card.
 * Streams the PI-level narrative over SSE from /api/pis/{pi}/lodestar,
 * with Generate SteerCo briefing (print-ready export), Refresh, and Copy.
 */
export default function LodestarBriefing({
  piName,
  headline,
  headlineAccent,
}: LodestarBriefingProps) {
  const [state, setState] = useState<StreamState>({
    narrative: "",
    version: "2.0",
    status: "idle",
    error: null,
    updatedAt: null,
  });
  const [copied, setCopied] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  const startStream = useCallback(() => {
    if (!piName) return;
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    setState((s) => ({ ...s, narrative: "", status: "streaming", error: null }));

    const es = new EventSource(`/api/pis/${encodeURIComponent(piName)}/lodestar`);
    esRef.current = es;

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "meta" && data.promptVersion) {
          setState((s) => ({
            ...s,
            version: String(data.promptVersion).replace(/^v/i, ""),
          }));
        } else if (data.type === "chunk") {
          setState((s) => ({ ...s, narrative: s.narrative + (data.text ?? "") }));
        } else if (data.type === "done") {
          es.close();
          esRef.current = null;
          setState((s) => ({ ...s, status: "complete", updatedAt: Date.now() }));
        } else if (data.type === "error") {
          es.close();
          esRef.current = null;
          setState((s) => ({
            ...s,
            status: "error",
            error: data.error ?? "Unable to load briefing.",
          }));
        }
      } catch {
        // Ignore malformed events; the stream will end with done/error.
      }
    };

    es.onerror = () => {
      es.close();
      esRef.current = null;
      setState((s) =>
        s.status === "complete"
          ? s
          : {
              ...s,
              status: s.narrative ? "complete" : "error",
              error: s.narrative ? null : "Unable to load briefing. Try Refresh analysis.",
              updatedAt: s.narrative ? Date.now() : s.updatedAt,
            },
      );
    };
  }, [piName]);

  useEffect(() => {
    startStream();
    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, [startStream]);

  const handleCopy = async () => {
    if (!state.narrative) return;
    try {
      await navigator.clipboard.writeText(state.narrative);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — nothing else to do.
    }
  };

  const handleGenerateSteerCo = () => {
    const date = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const narrative =
      state.narrative || "No briefing generated yet. Use Refresh analysis first.";
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>Northline Executive Briefing — ${date}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 720px; margin: 48px auto; color: #0F172A; line-height: 1.6; }
    h1 { font-size: 22px; font-weight: 700; color: #0B2A4A; margin-bottom: 4px; }
    .meta { font-size: 12px; color: #64748B; margin-bottom: 32px; }
    .badge { display: inline-block; background: #0B2A4A; color: #E8B547; font-size: 11px; font-weight: 600; padding: 2px 10px; border-radius: 999px; margin-bottom: 8px; }
    p { font-size: 14px; margin: 0 0 12px; white-space: pre-wrap; }
    .footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; }
    @media print { body { margin: 24px; } }
  </style>
</head>
<body>
  <div class="badge">Lodestar AI v${state.version} · Portfolio briefing</div>
  <h1>Program Increment Executive Briefing</h1>
  <div class="meta">Generated ${date} · Northline Delivery Intelligence</div>
  <p>${narrative.replace(/\n/g, "<br/>")}</p>
  <div class="footer">Powered by Lodestar AI · Northline Delivery Intelligence</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const timeLabel =
    state.status === "streaming"
      ? "Streaming…"
      : state.updatedAt
        ? "Updated just now"
        : "Awaiting analysis";

  // Render headline with the accent span in gold.
  let headlineNode: React.ReactNode = headline;
  if (headlineAccent && headline.includes(headlineAccent)) {
    const idx = headline.indexOf(headlineAccent);
    headlineNode = (
      <>
        {headline.slice(0, idx)}
        <span className="nl-gold">{headlineAccent}</span>
        {headline.slice(idx + headlineAccent.length)}
      </>
    );
  }

  return (
    <section
      className="nl-lodestar-card"
      aria-label="Lodestar AI portfolio briefing"
      data-testid="lodestar-briefing"
    >
      <div className="nl-lodestar-header">
        <div className="nl-lodestar-badge">
          <div className="nl-lodestar-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="#22C55E"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
          <span className="nl-lodestar-label">
            Lodestar AI{" "}
            <span className="nl-lodestar-version">· v{state.version} · Portfolio briefing</span>
          </span>
        </div>
        <div className="nl-lodestar-time">
          <span className="nl-pulse-dot" aria-hidden="true"></span>
          {timeLabel}
        </div>
      </div>

      <h2 className="nl-lodestar-headline" data-testid="briefing-headline">
        {headlineNode}
      </h2>

      {state.status === "error" ? (
        <p className="nl-lodestar-error" data-testid="briefing-error">
          {state.error}
        </p>
      ) : (
        <p className="nl-lodestar-body" data-testid="briefing-content">
          {state.narrative ||
            (state.status === "streaming" ? "" : "Generating portfolio analysis…")}
          {state.status === "streaming" && (
            <span className="nl-streaming-caret" aria-hidden="true" />
          )}
        </p>
      )}

      <div className="nl-lodestar-footer">
        <button
          className="nl-lodestar-btn nl-lodestar-btn-cta"
          onClick={handleGenerateSteerCo}
          data-testid="btn-generate-steerco"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
          Generate SteerCo briefing
        </button>
        <button
          className="nl-lodestar-btn"
          onClick={startStream}
          disabled={state.status === "streaming"}
          data-testid="btn-refresh-analysis"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          Refresh analysis
        </button>
        <button
          className="nl-lodestar-btn"
          onClick={handleCopy}
          disabled={!state.narrative}
          data-testid="btn-copy-briefing"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </section>
  );
}
