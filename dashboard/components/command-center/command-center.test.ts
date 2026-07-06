import { describe, it, expect } from "vitest";
import { categoryPresentation, ragForPI, shortDate, dateRange, relativeTime } from "./types";
import type { PIData } from "@/lib/api";

function pi(overrides: Partial<PIData>): PIData {
  return {
    name: "26.3",
    start_date: "2026-05-21",
    end_date: "2026-07-30",
    total_issues: 31,
    done_issues: 4,
    blocked_issues: 3,
    pct_complete: 18.2,
    critical_findings: 2,
    health: "red",
    sprints: [],
    ...overrides,
  };
}

describe("categoryPresentation", () => {
  it("maps rule engine categories to attention-card tags and CTAs", () => {
    expect(categoryPresentation("dependency")).toEqual({
      tag: "Blocker",
      tagClass: "nl-tag-blocker",
      cta: "Resolve",
    });
    expect(categoryPresentation("trajectory").cta).toBe("Triage");
    expect(categoryPresentation("flow").cta).toBe("Assign");
    expect(categoryPresentation("hygiene").cta).toBe("Review");
  });

  it("is case-insensitive and falls back gracefully", () => {
    expect(categoryPresentation("DEPENDENCY").tag).toBe("Blocker");
    expect(categoryPresentation("unknown").cta).toBe("Review");
  });
});

describe("ragForPI", () => {
  it("labels a complete PI", () => {
    expect(ragForPI(pi({ pct_complete: 100, health: "green" })).label).toBe("Complete");
  });
  it("labels a red PI at risk", () => {
    expect(ragForPI(pi({ health: "red" })).label).toBe("At risk");
  });
  it("labels an untouched PI as planned", () => {
    expect(ragForPI(pi({ pct_complete: 0, health: "green" })).label).toBe("Planned");
  });
  it("labels a healthy in-flight PI on track", () => {
    expect(ragForPI(pi({ health: "green", pct_complete: 60 })).label).toBe("On track");
  });
});

describe("date helpers", () => {
  it("formats short dates", () => {
    expect(shortDate("2026-05-21")).toMatch(/May 2[01]/);
    expect(shortDate(null)).toBe("—");
  });
  it("formats date ranges", () => {
    expect(dateRange("2026-05-21", "2026-07-30")).toContain("–");
  });
  it("formats relative time", () => {
    expect(relativeTime(new Date(Date.now() - 2 * 60000).toISOString())).toBe("2 min ago");
    expect(relativeTime(null)).toBe("—");
  });
});
