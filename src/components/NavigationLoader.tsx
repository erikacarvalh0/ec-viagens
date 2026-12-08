"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react";

import { Loader } from "@/design-system";

/** Gives up on a navigation that never changes the page (e.g. it failed). */
const GIVE_UP_MS = 15000;

/**
 * Shows the loader over the content area while a signed-in page opens
 * another one, so the menu and top bar stay put. It follows the clicked
 * links (and `start()` for code that navigates) until the path changes.
 * Done here rather than with `loading.tsx`, which would make the server
 * send its 200 status before a page can answer "not found" or redirect.
 */
export function useNavigationLoader() {
  const pathname = usePathname();
  const [pendingFrom, setPendingFrom] = useState<string | null>(null);
  const pending = pendingFrom !== null && pendingFrom === pathname;

  // Arriving anywhere ends the navigation. Without this, coming back to the
  // page it started from (e.g. saving a form returns to the trip) would look
  // like the same navigation still pending.
  useEffect(() => setPendingFrom(null), [pathname]);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setPendingFrom(null), GIVE_UP_MS);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const start = useCallback(() => setPendingFrom(pathname), [pathname]);

  const onClickCapture = useCallback((event: MouseEvent<HTMLElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element).closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute("download")) return;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin || url.pathname === pathname) return;
    setPendingFrom(pathname);
  }, [pathname]);

  return { pending, start, onClickCapture };
}

/** The content area, covered by the loader while a navigation is pending. */
export function NavigationContent({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <div className="shell__content" aria-busy={pending || undefined}>
      {children}
      {pending && <Loader className="shell-loader" />}
    </div>
  );
}
