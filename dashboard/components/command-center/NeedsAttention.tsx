import React from "react";
import Link from "next/link";
import type { Finding } from "@/lib/api";
import { categoryPresentation } from "./types";

const SEV_CLASS: Record<string, string> = {
  critical: "nl-sev-critical",
  warning: "nl-sev-warning",
  info: "nl-sev-info",
};

/**
 * The action queue: critical and warning findings with a category tag,
 * a CTA verb, and the Lodestar recommendation inset beneath each.
 */
export default function NeedsAttention({
  findings,
  maxItems = 3,
}: {
  findings: Finding[];
  maxItems?: number;
}) {
  const actionable = findings.filter(
    (f) => f.severity === "critical" || f.severity === "warning",
  );
  const shown = actionable.slice(0, maxItems);

  return (
    <section className="nl-card-panel" data-testid="needs-attention">
      <div className="nl-panel-header">
        <div className="nl-panel-title">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--danger)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          Needs attention
          {actionable.length > 0 && (
            <span className="nl-count-badge nl-count-danger">{actionable.length}</span>
          )}
        </div>
        <Link href="/findings" className="nl-link">
          View all →
        </Link>
      </div>

      {shown.length === 0 && (
        <div className="nl-empty">Nothing needs attention — the program is on track.</div>
      )}

      {shown.map((f) => {
        const pres = categoryPresentation(f.category);
        return (
          <Link
            href="/findings"
            className="nl-action-item"
            key={f.rule_id + f.title}
            data-testid="attention-item"
          >
            <div className="nl-action-top">
              <div
                className={`nl-severity-dot ${SEV_CLASS[f.severity] ?? "nl-sev-info"}`}
                aria-hidden="true"
              ></div>
              <div className="nl-action-main">
                <div className="nl-action-label">
                  <span className={`nl-action-tag ${pres.tagClass}`}>{pres.tag}</span>
                  {f.title}
                </div>
                <div className="nl-action-detail">{f.detail}</div>
              </div>
              <div className="nl-action-cta">
                {pres.cta}
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </div>
            {f.recommendation && (
              <div className="nl-rec-inset">
                <span className="nl-arrow" aria-hidden="true">
                  →
                </span>
                <span>{f.recommendation}</span>
              </div>
            )}
          </Link>
        );
      })}
    </section>
  );
}
