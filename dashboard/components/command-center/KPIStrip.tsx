import React from "react";
import type { KPI } from "./types";

const TONE_CLASS: Record<KPI["delta_tone"], string> = {
  good: "nl-delta-up",
  bad: "nl-delta-down",
  warn: "nl-delta-warn",
  neutral: "nl-delta-flat",
};

const ARROW: Record<KPI["delta_direction"], string> = {
  up: "▲",
  down: "▼",
  flat: "▬",
};

/** Highlight the number itself when the KPI is in a bad/warn state. */
function numClass(kpi: KPI): string {
  if (kpi.label === "Active blockers" && kpi.value > 0) return "nl-kpi-num nl-danger";
  if (kpi.delta_tone === "warn") return "nl-kpi-num nl-warning";
  if (kpi.delta_tone === "bad" && kpi.label === "Forecast confidence")
    return "nl-kpi-num nl-danger";
  return "nl-kpi-num";
}

function deltaText(kpi: KPI): string {
  const parts: string[] = [];
  if (kpi.delta != null && kpi.delta !== 0) {
    parts.push(`${kpi.delta} ${kpi.unit === "pts" || kpi.label === "Sprint velocity" ? "pts" : ""}`.trim());
  }
  if (kpi.context) parts.push(kpi.context);
  return parts.join(" · ") || "—";
}

/** Five-cell KPI strip beneath the Lodestar briefing. */
export default function KPIStrip({ kpis }: { kpis: KPI[] }) {
  return (
    <section className="nl-kpi-strip" aria-label="Key metrics" data-testid="kpi-strip">
      {kpis.map((kpi) => (
        <div className="nl-kpi" key={kpi.label} data-testid="kpi-card">
          <div className="nl-kpi-label">{kpi.label}</div>
          <div className="nl-kpi-value-row">
            <span className={numClass(kpi)} data-numeric>
              {Number.isInteger(kpi.value) ? kpi.value : kpi.value.toFixed(1)}
            </span>
            {kpi.unit && <span className="nl-kpi-unit">{kpi.unit}</span>}
          </div>
          <span className={`nl-delta ${TONE_CLASS[kpi.delta_tone]}`}>
            <span aria-hidden="true">{ARROW[kpi.delta_direction]}</span> {deltaText(kpi)}
          </span>
        </div>
      ))}
    </section>
  );
}
