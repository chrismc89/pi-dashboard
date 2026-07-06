// Server-side uses BACKEND_URL (internal Docker network), client-side uses relative paths.
// Called per-request so runtime env vars (injected by Azure Container Apps) are always read fresh.
function getApiBase(): string {
  if (typeof window === "undefined") {
    return process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  }
  return "";
}

// Keep export for legacy callers but now evaluates at call time via the function.
export const API_BASE = typeof window === "undefined"
  ? ""
  : "";

export interface SprintData {
  jira_id: number;
  name: string;
  state: string;
  start_date: string | null;
  end_date: string | null;
  total_issues: number;
  done_issues: number;
  blocked_issues: number;
  pct_complete: number;
}

export interface PIData {
  name: string;
  start_date: string | null;
  end_date: string | null;
  total_issues: number;
  done_issues: number;
  blocked_issues: number;
  pct_complete: number;
  critical_findings: number;
  health: string;
  sprints: SprintData[];
}

export interface Finding {
  rule_id: string;
  severity: "critical" | "warning" | "info";
  category: string;
  title: string;
  detail: string;
  recommendation: string;
  issue_keys: string[];
}

async function fetchJSON(path: string) {
  const base = getApiBase(); // read env fresh on every call
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000); // 30s timeout
  try {
    const res = await fetch(base + path, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) throw new Error("API error " + res.status);
    return res.json();
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  getOverview: () => fetchJSON("/api/overview"),
  getPIs: () => fetchJSON("/api/pis"),
  getFeatures: () => fetchJSON("/api/features"),
  getFindings: () => fetchJSON("/api/findings"),
  getSyncStatus: () => fetchJSON("/api/sync/status"),
};

export function healthToStatus(health: string) {
  if (health === "green") return "healthy" as const;
  if (health === "red") return "critical" as const;
  if (health === "amber" || health === "yellow") return "warning" as const;
  return "unknown" as const;
}