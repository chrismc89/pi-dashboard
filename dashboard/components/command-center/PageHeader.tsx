"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { relativeTime } from "./types";

export interface PageHeaderProps {
  lastSync: string | null;
}

/**
 * "Program overview" header row: title, last-synced timestamp,
 * and a Sync now button that revalidates the server-rendered data.
 */
export default function PageHeader({ lastSync }: PageHeaderProps) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);

  const now = new Date();
  const dateLabel = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeLabel = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const handleSync = () => {
    setSyncing(true);
    router.refresh();
    window.setTimeout(() => setSyncing(false), 1200);
  };

  return (
    <header className="nl-page-header">
      <h1 className="nl-page-title">Program overview</h1>
      <div className="nl-page-meta">
        <span className="nl-page-timestamp" suppressHydrationWarning>
          Last synced {relativeTime(lastSync)} · {dateLabel} · {timeLabel}
        </span>
        <button className="nl-btn" onClick={handleSync} disabled={syncing}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          {syncing ? "Syncing…" : "Sync now"}
        </button>
      </div>
    </header>
  );
}
