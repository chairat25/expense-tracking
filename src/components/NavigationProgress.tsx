"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export default function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  // When route finishes updating, dismiss top progress bar
  useEffect(() => {
    setNavigating(false);
  }, [pathname, searchParams]);

  // Intercept internal link clicks to trigger top progress bar immediately
  useEffect(() => {
    const handleAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest("a");
      if (!target) return;

      const href = target.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        target.target === "_blank" ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      try {
        const targetUrl = new URL(href, window.location.href);
        const currentUrl = new URL(window.location.href);

        if (
          targetUrl.origin === currentUrl.origin &&
          (targetUrl.pathname !== currentUrl.pathname ||
            targetUrl.search !== currentUrl.search)
        ) {
          setNavigating(true);
        }
      } catch {
        // Ignore invalid URL
      }
    };

    document.addEventListener("click", handleAnchorClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleAnchorClick, {
        capture: true,
      });
    };
  }, []);

  if (!navigating) return null;

  return (
    <div
      role="progressbar"
      aria-label="กำลังเปลี่ยนหน้า"
      aria-busy="true"
      className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none"
    >
      <div className="h-[2.5px] w-full bg-slate-900/40 backdrop-blur-xs overflow-hidden">
        <div className="h-full w-full bg-gradient-to-r from-emerald-500 via-rose-500 to-indigo-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
      </div>
    </div>
  );
}
