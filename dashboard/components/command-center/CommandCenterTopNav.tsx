import React from "react";
import Link from "next/link";

export interface CommandCenterTopNavProps {
  currentPath?: string;
  userName?: string;
  userInitials?: string;
}

const NAV_ITEMS = [
  { label: "Overview", href: "/" },
  { label: "Features", href: "/features" },
  { label: "Roadmap", href: "/roadmap" },
  { label: "Forecast", href: "/forecast" },
  { label: "Findings", href: "/findings" },
  { label: "Admin", href: "/admin" },
];

/** Gold compass mark — the Northline brand device. */
export function CompassMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="15" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
      <path
        d="M16 3 L18.2 14 L29 16 L18.2 18 L16 29 L13.8 18 L3 16 L13.8 14 Z"
        fill="#E8B547"
        stroke="rgba(255,255,255,0.3)"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2" fill="#fff" />
    </svg>
  );
}

/**
 * Northline top navigation for the Command Center overview route.
 * Navy-900 bar, gold compass brand mark, route links, user identity.
 */
export default function CommandCenterTopNav({
  currentPath = "/",
  userName = "Christopher McCourt",
  userInitials = "CM",
}: CommandCenterTopNavProps) {
  return (
    <nav className="nl-topnav" aria-label="Primary" data-testid="command-center-top-nav">
      <div className="nl-topnav-inner">
        <Link href="/" className="nl-brand">
          <CompassMark />
          <span className="nl-brand-name">Northline</span>
          <span className="nl-brand-tag">Delivery Intelligence</span>
        </Link>
        <ul className="nl-nav-links nav-links">
          {NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={currentPath === item.href ? "nl-active" : undefined}
                aria-current={currentPath === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="nl-nav-right">
          <span>{userName}</span>
          <div className="nl-avatar" aria-hidden="true">
            {userInitials}
          </div>
        </div>
      </div>
    </nav>
  );
}
