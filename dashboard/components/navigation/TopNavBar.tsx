"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { IconRefresh } from "@tabler/icons-react";
import LiveDataIndicator from "./LiveDataIndicator";
import NotificationBell from "./NotificationBell";
import GlobalSearch from "./GlobalSearch";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/features", label: "Features" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/forecast", label: "Forecast" },
  { href: "/findings", label: "Findings" },
  { href: "/stakeholders", label: "Stakeholder Analysis" },
  { href: "/admin", label: "Admin" },
];

/**
 * TopNavBar is the 56px utility bar above the main content area.
 *
 * Spec: Section 7.2
 * - Height: 56px
 * - Background: white
 * - Contents: page title, live data indicator, refresh, search, notifications, avatar
 */
export interface TopNavBarProps {
  liveTimestamp?: string;
  isLive?: boolean;
  notificationCount?: number;
  onRefresh?: () => void;
  onSearch?: () => void;
  userInitials?: string;
}

export default function TopNavBar({
  liveTimestamp,
  isLive = true,
  notificationCount = 0,
  onRefresh,
  onSearch,
  userInitials = "CM",
}: TopNavBarProps) {
  const pathname = usePathname();

  return (
    <header
      data-testid="top-nav-bar"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 56,
        background: "var(--color-nav-bg)",
        boxShadow: "var(--shadow-card)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 var(--space-5)",
        zIndex: 40,
      }}
    >
      {/* Left: logo + nav links */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-6)" }}>
        {/* Logo */}
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", textDecoration: "none" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 2L13.5 10.5L22 12L13.5 13.5L12 22L10.5 13.5L2 12L10.5 10.5L12 2Z"
              fill="var(--color-text-inverse)"
            />
          </svg>
          <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: "0.04em", color: "var(--color-text-inverse)", textTransform: "uppercase" }}>
            Northline
          </span>
        </Link>

        {/* Nav links */}
        <nav style={{ display: "flex", alignItems: "center", gap: "var(--space-1)" }}>
          {NAV_LINKS.map(({ href, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                style={{
                  padding: "6px var(--space-3)",
                  borderRadius: "var(--radius-md)",
                  textDecoration: "none",
                  fontSize: "var(--font-size-body)",
                  fontWeight: active ? 600 : 400,
                  color: active ? "var(--color-nav-active-text)" : "var(--color-nav-text-muted)",
                  background: active ? "var(--color-nav-active-bg)" : "transparent",
                  whiteSpace: "nowrap",
                }}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Right: utilities */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-4)",
        }}
      >
        <LiveDataIndicator timestamp={liveTimestamp} isLive={isLive} />

        <button
          type="button"
          data-testid="refresh-button"
          onClick={onRefresh}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "var(--space-1)",
            minHeight: 44,
            padding: "var(--space-2) var(--space-3)",
            border: "none",
            background: "transparent",
            color: "var(--color-text-secondary)",
            fontSize: "var(--font-size-body)",
            fontWeight: 500,
            cursor: "pointer",
            borderRadius: "var(--radius-md)",
          }}
        >
          <IconRefresh size={18} stroke={1.5} />
          <span>Refresh</span>
        </button>

        <GlobalSearch onSearch={onSearch} />

        <NotificationBell count={notificationCount} />

        <div
          data-testid="user-avatar"
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: "var(--color-brand-indigo)",
            color: "var(--color-text-inverse)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          {userInitials}
        </div>
      </div>
    </header>
  );
}
