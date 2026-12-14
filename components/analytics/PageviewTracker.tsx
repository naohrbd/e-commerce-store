"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * First-party page-view beacon for the storefront (not rendered in /admin).
 * Sends only the pathname (never the query string, which can contain search
 * terms or tokens), plus the external referrer and utm_source on the first
 * view. Uses sendBeacon so it never blocks navigation. The server ignores
 * bots and Do-Not-Track / Global Privacy Control browsers.
 */
export function PageviewTracker() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (!pathname) return;
    const payload: Record<string, string> = { path: pathname };
    if (first.current) {
      first.current = false;
      if (document.referrer) payload.referrer = document.referrer;
      const utm = new URLSearchParams(window.location.search).get("utm_source");
      if (utm) payload.utmSource = utm;
    }
    const body = JSON.stringify(payload);
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/analytics/collect", blob)) {
      void fetch("/api/analytics/collect", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
    }
  }, [pathname]);

  return null;
}
