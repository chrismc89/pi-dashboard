"use client";

import { usePathname } from "next/navigation";
import AppSidebar from "./AppSidebar";
import TopNavBar from "./TopNavBar";
import MobileBottomNav from "./MobileBottomNav";
import CommandCenterTopNav from "../command-center/CommandCenterTopNav";

/**
 * LayoutSelector conditionally renders navigation based on the current route.
 *
 * - On the overview route ("/"), renders CommandCenterTopNav instead of the sidebar.
 * - On all other routes, renders the standard AppSidebar + TopNavBar + MobileBottomNav.
 *
 * Validates: Requirements 1.6, 1.7
 */
export default function LayoutSelector() {
  const pathname = usePathname();
  const isOverview = pathname === "/";

  if (isOverview) {
    return (
      <CommandCenterTopNav
        currentPath={pathname}
        userName="Christopher McCourt"
        userInitials="CM"
      />
    );
  }

  return (
    <>
      <AppSidebar />
      <TopNavBar />
      <MobileBottomNav />
    </>
  );
}

/**
 * Hook to check if the current route is the Command Center overview.
 * Used by MainContentWrapper to conditionally apply layout styles.
 */
export function useIsCommandCenter(): boolean {
  const pathname = usePathname();
  return pathname === "/";
}
