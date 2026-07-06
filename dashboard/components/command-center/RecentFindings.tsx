import React from "react";
import Link from "next/link";
import type { Finding } from "@/lib/api";

const SEV_COLOR: Record<string, string> = {
  critical: "var(--danger)",
  warning: "var(--warning)",
  info: "var(--info)",
};

const SEV_TAG_STYLE: Record<string, React.CSSProperties> = {
  critical: { background: "var(--danger-bg)", color: "var(--danger)" },
  warning: { background: "var(--warning-bg)", color: "var(--warning)" },
  info: { background: "var(--info-bg)", color: "var(--info)" },
};

/** Recent findings with a severity rail, source key, and impact tag. */
export default function RecentFindings({
  findings,
  maxItems = 3,
}: {
  findings: Finding[];
  maxItems?: number;
}) {
  const shown = findings.slice(0, maxItems);

  return (
    <section className="nl-card-panel" data-testid="recent-findings">
      <div className="nl-panel-header">
        <div className="nl-panel-title">Recent findings</div>
        <Link href="/findings" className="nl-link">
          View all →
        </Link>
      </div>

      {shown.length === 0 && <div className="nl-empty">No findings yet.</div>}

      {shown.map((f) => (
        <div className="nl-finding-row" key={f.rule_id + f.title} data-testid="finding-row">
          <div
            className="nl-finding-bar"
            style={{ background: SEV_COLOR[f.severity] ?? "var(--info)" }}
            aria-hidden="true"
          ></div>
          <div className="nl-finding-content">
            <div className="nl-finding-text">{f.title}</div>
            <div className="nl-finding-meta">
              {f.issue_keys?.[0] && (
                <span className="nl-finding-feature">{f.issue_keys[0]}</span>
              )}
              <span
                className="nl-impact-tag"
                style={SEV_TAG_STYLE[f.severity] ?? SEV_TAG_STYLE.info}
              >
                {f.severity}
              </span>
              <span>{f.category}</span>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
