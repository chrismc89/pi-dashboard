import React from "react";
import type { PIData } from "@/lib/api";
import type { TeamHealth } from "./types";
import { ragForPI, dateRange } from "./types";

function fillClass(pi: PIData): string {
  if (pi.pct_complete >= 100) return "nl-fill-complete";
  if (pi.health === "red") return "nl-fill-danger";
  if (pi.health === "amber" || pi.health === "yellow") return "nl-fill-warning";
  return "nl-fill-success";
}

function condensedFillColor(pi: PIData): string {
  if (pi.pct_complete >= 80) return "#22C55E";
  if (pi.health === "red") return "var(--danger)";
  if (pi.health === "amber" || pi.health === "yellow") return "var(--warning)";
  return "var(--success)";
}

function daysRemaining(pi: PIData): number {
  if (!pi.end_date) return 0;
  const end = new Date(pi.end_date);
  if (isNaN(end.getTime())) return 0;
  return Math.max(Math.ceil((end.getTime() - Date.now()) / 86400000), 0);
}

function sprintsRemaining(pi: PIData): number {
  return pi.sprints.filter((s) => s.state === "future" || s.state === "active").length;
}

const TEAM_DOT: Record<TeamHealth["status"], string> = {
  "on-track": "var(--success)",
  "at-risk": "var(--warning)",
  blocker: "var(--warning)",
};

function teamBadgeStyle(status: TeamHealth["status"]): React.CSSProperties {
  if (status === "blocker")
    return { background: "var(--danger-bg)", color: "var(--danger)" };
  if (status === "at-risk")
    return { background: "var(--warning-bg)", color: "var(--warning)" };
  return { background: "var(--success-bg)", color: "var(--success)" };
}

/** Scale story counts into 3–18px mini-bar heights. */
function miniBarHeights(t: TeamHealth): [number, number, number] {
  const max = Math.max(t.done_stories, t.in_progress_stories, t.todo_stories, 1);
  const h = (n: number) => Math.max(Math.round((n / max) * 17), 3);
  return [h(t.done_stories), h(t.in_progress_stories), h(t.todo_stories)];
}

/**
 * Program increment health panel: the current PI expanded with a
 * progress bar and stat row, other PIs condensed, and the per-team
 * health rollup for the current PI.
 */
export default function PIHealthPanel({
  currentPI,
  otherPIs,
  teamHealth,
}: {
  currentPI: PIData | null;
  otherPIs: PIData[];
  teamHealth: TeamHealth[];
}) {
  return (
    <section className="nl-card-panel" data-testid="pi-health-panel">
      <div className="nl-panel-header">
        <div className="nl-panel-title">Program increment health</div>
      </div>

      {currentPI && (
        <div className="nl-pi-active" data-testid="pi-active">
          <div className="nl-pi-active-header">
            <div className="nl-pi-active-title">
              <span className="nl-pi-name">PI {currentPI.name}</span>
              <span className="nl-pi-dates">
                {dateRange(currentPI.start_date, currentPI.end_date)}
              </span>
            </div>
            <span className={`nl-rag-badge ${ragForPI(currentPI).className}`}>
              {ragForPI(currentPI).label}
            </span>
          </div>
          <div className="nl-pi-progress-row">
            <div className="nl-pi-progress-track">
              <div
                className={`nl-pi-progress-fill ${fillClass(currentPI)}`}
                style={{ width: `${Math.min(currentPI.pct_complete, 100)}%` }}
              ></div>
            </div>
            <span className="nl-pi-pct">{Math.round(currentPI.pct_complete)}%</span>
          </div>
          <div className="nl-pi-stats">
            <div className="nl-pi-stat">
              <div className="nl-pi-stat-icon" style={{ background: "var(--success-bg)" }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--success)"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <span>
                <span className="nl-pi-stat-val">
                  {currentPI.done_issues}/{currentPI.total_issues}
                </span>{" "}
                done
              </span>
            </div>
            <div className="nl-pi-stat">
              <div className="nl-pi-stat-icon" style={{ background: "var(--danger-bg)" }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--danger)"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                </svg>
              </div>
              <span>
                <span className="nl-pi-stat-val">{currentPI.blocked_issues}</span> blocked
              </span>
            </div>
            <div className="nl-pi-stat">
              <div className="nl-pi-stat-icon" style={{ background: "var(--purple-bg)" }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--purple)"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                </svg>
              </div>
              <span>
                <span className="nl-pi-stat-val">{sprintsRemaining(currentPI)}</span> sprints
                left
              </span>
            </div>
            <div className="nl-pi-stat">
              <div className="nl-pi-stat-icon" style={{ background: "var(--info-bg)" }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--info)"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <span>
                <span className="nl-pi-stat-val">{daysRemaining(currentPI)}</span> days
              </span>
            </div>
          </div>
        </div>
      )}

      {otherPIs.map((pi) => {
        const rag = ragForPI(pi);
        return (
          <div className="nl-pi-condensed" key={pi.name} data-testid="pi-condensed">
            <span className="nl-pi-c-name">PI {pi.name}</span>
            <span className="nl-pi-c-dates">{dateRange(pi.start_date, pi.end_date)}</span>
            <span className={`nl-rag-badge nl-rag-sm ${rag.className}`}>{rag.label}</span>
            <div className="nl-pi-c-bar">
              <div
                className="nl-pi-c-fill"
                style={{
                  width: `${Math.min(pi.pct_complete, 100)}%`,
                  background: condensedFillColor(pi),
                }}
              ></div>
            </div>
            <span className={`nl-pi-c-pct ${pi.pct_complete === 0 ? "nl-muted" : ""}`}>
              {Math.round(pi.pct_complete)}%
            </span>
          </div>
        );
      })}

      {teamHealth.length > 0 && currentPI && (
        <>
          <div className="nl-team-section-header">Team health · PI {currentPI.name}</div>
          {teamHealth.map((t) => {
            const [hDone, hProg, hTodo] = miniBarHeights(t);
            return (
              <div className="nl-team-row" key={t.team} data-testid="team-row">
                <div
                  className="nl-team-dot"
                  style={{ background: TEAM_DOT[t.status] }}
                  aria-hidden="true"
                ></div>
                <span className="nl-team-name">{t.team}</span>
                <span className="nl-team-features">
                  {t.feature_count} feature{t.feature_count !== 1 ? "s" : ""} ·{" "}
                  {t.blocked_features} blocked
                </span>
                <div className="nl-mini-bars" aria-hidden="true">
                  <div className="nl-m-bar nl-m-done" style={{ height: hDone }}></div>
                  <div className="nl-m-bar nl-m-prog" style={{ height: hProg }}></div>
                  <div className="nl-m-bar nl-m-todo" style={{ height: hTodo }}></div>
                </div>
                <span className="nl-team-badge" style={teamBadgeStyle(t.status)}>
                  {t.status_label}
                </span>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
