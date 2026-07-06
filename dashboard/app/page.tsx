import "./command-center.css";
import { api } from "@/lib/api";
import type { Finding } from "@/lib/api";
import type { OverviewData } from "@/components/command-center/types";
import PageHeader from "@/components/command-center/PageHeader";
import LodestarBriefing from "@/components/command-center/LodestarBriefing";
import KPIStrip from "@/components/command-center/KPIStrip";
import NeedsAttention from "@/components/command-center/NeedsAttention";
import PIHealthPanel from "@/components/command-center/PIHealthPanel";
import RecentFindings from "@/components/command-center/RecentFindings";
import ExecutiveBriefingCard, {
  CommandCenterFooter,
} from "@/components/command-center/ExecutiveBriefingCard";

export const dynamic = "force-dynamic";

/** Build the briefing headline + gold accent from program state. */
function buildHeadline(overview: OverviewData): {
  headline: string;
  accent: string;
} {
  const pi = overview.current_pi;
  if (!pi) {
    return {
      headline: "No active program increment — upload data to begin.",
      accent: "",
    };
  }
  const crit = overview.critical_findings;
  if (pi.health === "red" && crit > 0) {
    const accent = `${crit} critical finding${crit !== 1 ? "s" : ""}`;
    return {
      headline: `PI ${pi.name} is at risk — ${accent} need${crit === 1 ? "s" : ""} attention this week.`,
      accent,
    };
  }
  if (pi.health === "amber" || pi.health === "yellow") {
    const accent = "trending off plan";
    return {
      headline: `PI ${pi.name} is ${accent} — early intervention can recover the timeline.`,
      accent,
    };
  }
  const accent = "on track";
  return {
    headline: `PI ${pi.name} is ${accent} — ${Math.round(pi.pct_complete)}% complete with momentum holding.`,
    accent,
  };
}

async function getData(): Promise<{
  overview: OverviewData | null;
  findings: Finding[];
  error?: string;
}> {
  try {
    const [overview, findings] = await Promise.all([
      api.getOverview() as Promise<OverviewData>,
      api.getFindings() as Promise<Finding[]>,
    ]);
    return { overview, findings };
  } catch (err) {
    console.error("[overview] getData failed:", err);
    return { overview: null, findings: [], error: String(err) };
  }
}

export default async function CommandCenterPage() {
  const { overview, findings } = await getData();

  if (!overview) {
    return (
      <div className="nl-page">
        <header className="nl-page-header">
          <h1 className="nl-page-title">Program overview</h1>
        </header>
        <div className="nl-card-panel">
          <div className="nl-empty">
            Unable to reach the Northline API. The backend may still be starting up — wait 30 seconds and refresh.
          </div>
        </div>
      </div>
    );
  }

  const { headline, accent } = buildHeadline(overview);

  return (
    <div className="nl-page">
      <PageHeader lastSync={overview.last_sync} />

      <LodestarBriefing
        piName={overview.current_pi?.name ?? null}
        headline={headline}
        headlineAccent={accent}
      />

      <KPIStrip kpis={overview.kpis} />

      <div className="nl-grid-main">
        <NeedsAttention findings={findings} />
        <PIHealthPanel
          currentPI={overview.current_pi}
          otherPIs={overview.other_pis}
          teamHealth={overview.team_health}
        />
      </div>

      <div className="nl-grid-bottom">
        <RecentFindings findings={findings} />
        <ExecutiveBriefingCard findings={findings} />
      </div>

      <CommandCenterFooter />
    </div>
  );
}
