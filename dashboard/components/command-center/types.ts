import type { PIData, Finding } from "@/lib/api";

/** KPI as returned by GET /api/overview */
export interface KPI {
  label: string;
  value: number;
  unit?: string | null;
  delta?: number | null;
  delta_direction: "up" | "down" | "flat";
  delta_tone: "good" | "bad" | "warn" | "neutral";
  context?: string | null;
}

/** Team health rollup as returned by GET /api/overview */
export interface TeamHealth {
  team: string;
  feature_count: number;
  blocked_features: number;
  done_stories: number;
  in_progress_stories: number;
  todo_stories: number;
  status: "on-track" | "at-risk" | "blocker";
  status_label: string;
}

/** GET /api/overview response */
export interface OverviewData {
  generated_at: string;
  last_sync: string | null;
  current_pi: PIData | null;
  other_pis: PIData[];
  kpis: KPI[];
  team_health: TeamHealth[];
  critical_findings: number;
  warning_findings: number;
}

export type { Finding };

/** Finding category → attention-card presentation */
export interface CategoryPresentation {
  tag: string;
  tagClass: string;
  cta: string;
}

const CATEGORY_MAP: Record<string, CategoryPresentation> = {
  dependency: { tag: "Blocker", tagClass: "nl-tag-blocker", cta: "Resolve" },
  trajectory: { tag: "Slippage", tagClass: "nl-tag-slippage", cta: "Triage" },
  flow: { tag: "Capacity", tagClass: "nl-tag-capacity", cta: "Assign" },
  hygiene: { tag: "Hygiene", tagClass: "nl-tag-dependency", cta: "Review" },
};

export function categoryPresentation(category: string): CategoryPresentation {
  return (
    CATEGORY_MAP[category?.toLowerCase()] ?? {
      tag: category || "Finding",
      tagClass: "nl-tag-dependency",
      cta: "Review",
    }
  );
}

/** PI health → RAG badge label + class */
export function ragForPI(pi: PIData): { label: string; className: string } {
  if (pi.pct_complete >= 100) return { label: "Complete", className: "nl-rag-complete" };
  if (pi.health === "red") return { label: "At risk", className: "nl-rag-at-risk" };
  if (pi.health === "amber" || pi.health === "yellow")
    return { label: "At risk", className: "nl-rag-at-risk" };
  if (pi.total_issues === 0 || pi.pct_complete === 0)
    return { label: "Planned", className: "nl-rag-planned" };
  return { label: "On track", className: "nl-rag-on-track" };
}

/** Format an ISO date as e.g. "May 20" */
export function shortDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** "May 20 – Jul 29" */
export function dateRange(start: string | null, end: string | null): string {
  return `${shortDate(start)} – ${shortDate(end)}`;
}

/** Relative time, e.g. "2 min ago" */
export function relativeTime(iso: string | null): string {
  if (!iso) return "—";
  const then = new Date(iso).getTime();
  if (isNaN(then)) return "—";
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}
