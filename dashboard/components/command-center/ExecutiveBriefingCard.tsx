"use client";

import React from "react";
import Link from "next/link";
import type { Finding } from "@/lib/api";

/**
 * Executive briefing card: compiles current findings into a
 * print-ready SteerCo document, plus quick navigation to key views.
 */
export default function ExecutiveBriefingCard({ findings }: { findings: Finding[] }) {
  const handleGenerate = () => {
    const date = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    const rows = findings
      .slice(0, 12)
      .map(
        (f) => `
      <tr>
        <td class="sev sev-${f.severity}">${f.severity}</td>
        <td><strong>${f.title}</strong><br/><span class="detail">${f.detail ?? ""}</span>
        ${f.recommendation ? `<div class="rec">→ ${f.recommendation}</div>` : ""}</td>
      </tr>`,
      )
      .join("");
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>Northline Executive Briefing — ${date}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; max-width: 760px; margin: 48px auto; color: #0F172A; line-height: 1.55; }
    h1 { font-size: 22px; font-weight: 700; color: #0B2A4A; margin-bottom: 4px; }
    .meta { font-size: 12px; color: #64748B; margin-bottom: 28px; }
    .badge { display: inline-block; background: #0B2A4A; color: #E8B547; font-size: 11px; font-weight: 600; padding: 2px 10px; border-radius: 999px; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    td { border-top: 1px solid #E2E8F0; padding: 10px 8px; vertical-align: top; }
    .sev { text-transform: uppercase; font-size: 10px; font-weight: 700; white-space: nowrap; width: 70px; }
    .sev-critical { color: #B91C1C; } .sev-warning { color: #B45309; } .sev-info { color: #1D4ED8; }
    .detail { color: #64748B; font-size: 12px; }
    .rec { background: #EEF3F9; color: #0E3459; border-radius: 6px; padding: 6px 10px; font-size: 12px; margin-top: 6px; }
    .footer { margin-top: 42px; padding-top: 14px; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; }
    @media print { body { margin: 24px; } }
  </style>
</head>
<body>
  <div class="badge">Lodestar AI · Findings & recommendations</div>
  <h1>Program Increment Executive Briefing</h1>
  <div class="meta">Generated ${date} · Northline Delivery Intelligence</div>
  <table>${rows || "<tr><td>No findings recorded.</td></tr>"}</table>
  <div class="footer">Powered by Lodestar AI · Northline Delivery Intelligence</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  return (
    <div className="nl-bottom-stack">
      <div className="nl-briefing-card" data-testid="executive-briefing">
        <div className="nl-briefing-title">Executive briefing</div>
        <div className="nl-briefing-desc">
          Generate a SteerCo-ready briefing document that compiles findings, risks, and
          Lodestar AI recommendations into an executive summary with action items and
          confidence scoring.
        </div>
        <button
          className="nl-btn nl-btn-gold"
          style={{ alignSelf: "flex-start" }}
          onClick={handleGenerate}
        >
          <svg
            width="14"
            height="14"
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
          Generate briefing
        </button>
      </div>

      <div className="nl-card-panel nl-quicknav-panel">
        <div className="nl-quicknav-title">Quick navigation</div>
        <div className="nl-quick-nav">
          <Link href="/roadmap" className="nl-quick-nav-item">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--navy-700)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            <div>
              <div className="nl-qn-label">Roadmap</div>
              <div className="nl-qn-sub">Timeline view</div>
            </div>
          </Link>
          <Link href="/forecast" className="nl-quick-nav-item">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--navy-700)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="12" y1="20" x2="12" y2="10" />
              <line x1="18" y1="20" x2="18" y2="4" />
              <line x1="6" y1="20" x2="6" y2="16" />
            </svg>
            <div>
              <div className="nl-qn-label">Forecast</div>
              <div className="nl-qn-sub">Monte Carlo</div>
            </div>
          </Link>
          <Link href="/features" className="nl-quick-nav-item">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--navy-700)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <div>
              <div className="nl-qn-label">Features</div>
              <div className="nl-qn-sub">All stories</div>
            </div>
          </Link>
          <Link href="/findings" className="nl-quick-nav-item">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--navy-700)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <div>
              <div className="nl-qn-label">Findings</div>
              <div className="nl-qn-sub">Risk engine</div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}

/** "Powered by Lodestar AI" footer. */
export function CommandCenterFooter() {
  return (
    <footer className="nl-page-footer">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="rgba(34,197,94,0.65)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
      <span>
        Powered by <strong>Lodestar AI</strong>
      </span>
    </footer>
  );
}
