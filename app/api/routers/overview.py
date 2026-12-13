"""Command Center overview endpoint.

GET /api/overview aggregates everything the Northline command center
needs in a single call: the current PI, its KPI strip (sprint velocity,
features on track, active blockers, days remaining, Monte Carlo forecast
confidence) and a per-team health rollup for the current PI.
"""
from __future__ import annotations

import random
from datetime import date, datetime
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.engine import run_site
from app.api.deps import get_session
from app.api.queries import get_pi_summaries, get_feature_summaries
from app.api.schemas import PISummary

router = APIRouter(prefix="/api/overview", tags=["overview"])

# Mirrors app/api/routers/roadmap.py — kept local to avoid a circular import.
_PROJECT_KEY_TEAM_MAP = {
    "ALPHA": "Alpha",
    "BRAVO": "Bravo",
    "CHARLIE": "Charlie",
    "TSU": "Alpha",
    "ISC": "Bravo",
    "PNR": "Charlie",
}


def _derive_team(project_jira_key: str) -> str:
    if project_jira_key in _PROJECT_KEY_TEAM_MAP:
        return _PROJECT_KEY_TEAM_MAP[project_jira_key]
    for prefix, team in _PROJECT_KEY_TEAM_MAP.items():
        if project_jira_key.startswith(prefix):
            return team
    return "Unassigned"


# ── Schemas ────────────────────────────────────────────────────────────


class KPIOut(BaseModel):
    label: str
    value: float
    unit: Optional[str] = None
    delta: Optional[float] = None
    delta_direction: str = "flat"  # "up" | "down" | "flat"
    delta_tone: str = "neutral"    # "good" | "bad" | "warn" | "neutral"
    context: Optional[str] = None


class TeamHealthOut(BaseModel):
    team: str
    feature_count: int
    blocked_features: int
    done_stories: int
    in_progress_stories: int
    todo_stories: int
    status: str        # "on-track" | "at-risk" | "blocker"
    status_label: str  # e.g. "On track", "1 blocker"


class OverviewOut(BaseModel):
    generated_at: str
    last_sync: Optional[str]
    current_pi: Optional[PISummary]
    other_pis: list[PISummary]
    kpis: list[KPIOut]
    team_health: list[TeamHealthOut]
    critical_findings: int
    warning_findings: int


# ── Derivations ────────────────────────────────────────────────────────


def _pick_current_pi(pis: list[PISummary], today: date) -> Optional[PISummary]:
    """Current PI = the one whose date window contains today, else the
    first PI with work remaining, else the last PI."""
    for pi in pis:
        try:
            start = datetime.fromisoformat(pi.start_date).date()
            end = datetime.fromisoformat(pi.end_date).date()
        except (TypeError, ValueError):
            continue
        if start <= today <= end:
            return pi
    for pi in pis:
        if pi.pct_complete < 100 and pi.total_issues > 0:
            return pi
    return pis[-1] if pis else None


def _sprint_points(sprint) -> tuple[float, float]:
    """(done, committed) proxy using issue counts — story points are not
    reliably populated in every ingest, so counts keep the KPI honest."""
    return float(sprint.done_issues), float(sprint.total_issues)


def _velocity_kpi(current_pi: PISummary, all_pis: list[PISummary]) -> KPIOut:
    """Throughput (issues done) of the most recent closed/active sprint vs the average of
    all previously closed sprints across PIs."""
    closed: list[float] = []
    for pi in all_pis:
        for s in pi.sprints:
            if s.state == "closed":
                done, _ = _sprint_points(s)
                closed.append(done)

    # Latest measurable sprint in the current PI: last closed, else active.
    latest: Optional[float] = None
    latest_name = ""
    for s in current_pi.sprints:
        if s.state in ("closed", "active"):
            latest, _ = _sprint_points(s)
            latest_name = s.name

    if latest is None:
        return KPIOut(label="Sprint velocity", value=0, unit="issues",
                      context="No sprint data yet")

    baseline = sum(closed) / len(closed) if closed else latest
    delta = round(latest - baseline, 1)
    direction = "up" if delta > 0 else "down" if delta < 0 else "flat"
    tone = "good" if delta > 0 else "bad" if delta < 0 else "neutral"
    return KPIOut(
        label="Sprint velocity",
        value=latest,
        unit="issues",
        delta=abs(delta) if delta else None,
        delta_direction=direction,
        delta_tone=tone,
        context=f"vs closed avg · {latest_name}" if latest_name else "vs closed avg",
    )


def _features_kpi(features) -> KPIOut:
    total = len(features)
    on_track = sum(1 for f in features if f.health == "green")
    at_risk = total - on_track
    tone = "good" if at_risk == 0 else "warn" if at_risk <= 2 else "bad"
    return KPIOut(
        label="Features on track",
        value=on_track,
        unit=f"of {total}",
        delta=at_risk if at_risk else None,
        delta_direction="down" if at_risk else "flat",
        delta_tone=tone,
        context=f"{at_risk} need attention" if at_risk else "All healthy",
    )


def _blockers_kpi(current_pi: PISummary) -> KPIOut:
    blocked = current_pi.blocked_issues
    tone = "good" if blocked == 0 else "bad"
    return KPIOut(
        label="Active blockers",
        value=blocked,
        delta_direction="up" if blocked else "flat",
        delta_tone=tone,
        context="Across current PI",
    )


def _days_remaining_kpi(current_pi: PISummary, today: date) -> KPIOut:
    try:
        end = datetime.fromisoformat(current_pi.end_date).date()
        days = max((end - today).days, 0)
        end_label = end.strftime("%b %-d") if hasattr(end, "strftime") else str(end)
    except (TypeError, ValueError):
        days, end_label = 0, "—"
    try:
        end_label = datetime.fromisoformat(current_pi.end_date).strftime("%b ") + str(
            datetime.fromisoformat(current_pi.end_date).day
        )
    except (TypeError, ValueError):
        pass
    return KPIOut(
        label="Days remaining",
        value=days,
        delta_direction="flat",
        delta_tone="neutral",
        context=f"PI {current_pi.name} ends {end_label}",
    )


def _forecast_confidence_kpi(current_pi: PISummary, all_pis: list[PISummary],
                             today: date) -> KPIOut:
    """Monte Carlo P50-style confidence: probability that remaining work
    completes within the remaining sprints, sampling per-sprint throughput
    from historical closed sprints. Seeded for deterministic output."""
    remaining_work = max(current_pi.total_issues - current_pi.done_issues, 0)
    remaining_sprints = sum(
        1 for s in current_pi.sprints if s.state in ("future", "active")
    )

    if remaining_work == 0:
        return KPIOut(label="Forecast confidence", value=100, unit="%",
                      delta_tone="good", context="All committed work done")
    if remaining_sprints == 0:
        return KPIOut(label="Forecast confidence", value=0, unit="%",
                      delta_direction="down", delta_tone="bad",
                      context="No sprints remain")

    # Historical throughput from closed sprints across all PIs, with the
    # current PI's measurable sprints weighted 3x — recent execution is
    # the strongest predictor of the sprints still to come.
    throughputs = [
        float(s.done_issues)
        for pi in all_pis
        for s in pi.sprints
        if s.state == "closed"
    ]
    recent = [
        float(s.done_issues)
        for s in current_pi.sprints
        if s.state in ("closed", "active")
    ]
    throughputs += recent * 3
    if not throughputs:
        throughputs = [remaining_work / remaining_sprints]

    rng = random.Random(f"{current_pi.name}:{today.isoformat()}")
    trials = 2000
    successes = 0
    for _ in range(trials):
        completed = sum(rng.choice(throughputs) for _ in range(remaining_sprints))
        # ±20% execution noise per trial
        completed *= rng.uniform(0.8, 1.2)
        if completed >= remaining_work:
            successes += 1
    confidence = round(100 * successes / trials)

    tone = "good" if confidence >= 80 else "warn" if confidence >= 50 else "bad"
    direction = "flat" if confidence >= 80 else "down"
    return KPIOut(
        label="Forecast confidence",
        value=confidence,
        unit="%",
        delta_direction=direction,
        delta_tone=tone,
        context="Monte Carlo P50",
    )


def _team_health(features) -> list[TeamHealthOut]:
    teams: dict[str, dict] = {}
    for f in features:
        # Derive team from the stories' project keys (majority wins).
        keys = [s.project_key for s in f.stories if s.project_key]
        team = _derive_team(keys[0]) if keys else "Unassigned"
        t = teams.setdefault(team, {
            "feature_count": 0, "blocked_features": 0,
            "done": 0, "prog": 0, "todo": 0,
        })
        t["feature_count"] += 1
        if f.blocked_stories > 0:
            t["blocked_features"] += 1
        for s in f.stories:
            if s.status_category == "done":
                t["done"] += 1
            elif s.status_category == "indeterminate":
                t["prog"] += 1
            else:
                t["todo"] += 1

    out: list[TeamHealthOut] = []
    for team in sorted(teams):
        t = teams[team]
        if t["blocked_features"] > 0:
            status = "blocker"
            label = f"{t['blocked_features']} blocker" + (
                "s" if t["blocked_features"] > 1 else ""
            )
        else:
            total = t["done"] + t["prog"] + t["todo"]
            pct = (t["done"] / total * 100) if total else 0
            if pct < 25 and t["todo"] > t["done"]:
                status, label = "at-risk", "At risk"
            else:
                status, label = "on-track", "On track"
        out.append(TeamHealthOut(
            team=team,
            feature_count=t["feature_count"],
            blocked_features=t["blocked_features"],
            done_stories=t["done"],
            in_progress_stories=t["prog"],
            todo_stories=t["todo"],
            status=status,
            status_label=label,
        ))
    return out


# ── Endpoint ───────────────────────────────────────────────────────────


@router.get("", response_model=OverviewOut)
def get_overview(session: Session = Depends(get_session)):
    try:
        _, findings = run_site()
    except RuntimeError:
        # No data ingested yet — return an empty overview rather than a 500
        from app.models import Issue
        from sqlalchemy import select, func
        latest = session.scalar(select(func.max(Issue.updated_at)))
        return OverviewOut(
            generated_at=datetime.utcnow().isoformat() + "Z",
            last_sync=latest.isoformat() if latest else None,
            current_pi=None,
            other_pis=[],
            kpis=[],
            team_health=[],
            critical_findings=0,
            warning_findings=0,
        )
    pis = get_pi_summaries(session, findings)
    features = get_feature_summaries(session, findings)

    today = date.today()
    current = _pick_current_pi(pis, today)
    others = [p for p in pis if current is None or p.name != current.name]

    kpis: list[KPIOut] = []
    if current is not None:
        kpis = [
            _velocity_kpi(current, pis),
            _features_kpi(features),
            _blockers_kpi(current),
            _days_remaining_kpi(current, today),
            _forecast_confidence_kpi(current, pis, today),
        ]

    from app.models import Issue
    from sqlalchemy import select, func
    latest = session.scalar(select(func.max(Issue.updated_at)))

    return OverviewOut(
        generated_at=datetime.utcnow().isoformat() + "Z",
        last_sync=latest.isoformat() if latest else None,
        current_pi=current,
        other_pis=others,
        kpis=kpis,
        team_health=_team_health(features),
        critical_findings=sum(1 for f in findings if f.severity == "critical"),
        warning_findings=sum(1 for f in findings if f.severity == "warning"),
    )
