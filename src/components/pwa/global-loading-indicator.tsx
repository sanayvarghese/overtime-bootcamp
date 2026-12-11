"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

function GlobalLoadingInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();

  const [navigating, setNavigating] = useState(false);
  const [networkActiveCount, setNetworkActiveCount] = useState(0);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stop navigation spinner whenever route settles
  useEffect(() => {
    setNavigating(false);
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, [pathname, searchParams]);

  // Start navigation spinner immediately when clicking any internal link
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = (e.target as HTMLElement | null)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (
        !href ||
        href.startsWith("#") ||
        href.startsWith("http") ||
        href.startsWith("mailto:") ||
        target.getAttribute("target") === "_blank"
      ) {
        return;
      }
      if (href !== pathname) {
        setNavigating(true);
        if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = setTimeout(() => setNavigating(false), 6000);
      }
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [pathname]);

  // Track active API / Supabase fetch calls globally
  useEffect(() => {
    if (typeof window === "undefined") return;
    const origFetch = window.fetch.bind(window);

    window.fetch = async (...args) => {
      const urlStr =
        typeof args[0] === "string"
          ? args[0]
          : args[0] instanceof Request
            ? args[0].url
            : "";
      const shouldTrack =
        urlStr.includes("/api/") || urlStr.includes("supabase.co");

      if (!shouldTrack) {
        return origFetch(...args);
      }

      setNetworkActiveCount((c) => c + 1);
      try {
        return await origFetch(...args);
      } finally {
        setNetworkActiveCount((c) => Math.max(0, c - 1));
      }
    };

    return () => {
      window.fetch = origFetch;
    };
  }, []);

  const isBusy =
    navigating || networkActiveCount > 0 || isFetching > 0 || isMutating > 0;

  if (!isBusy) return null;

  return (
    <>
      {/* Top progress bar */}
      <div className="fixed top-0 left-0 right-0 z-[120] h-0.5 bg-slate-200 overflow-hidden">
        <div className="h-full w-1/2 bg-slate-900 animate-[pulse_0.9s_ease-in-out_infinite]" />
      </div>

      {/* Subtle corner spinner pill */}
      <div className="fixed top-3 right-3 z-[120] flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-900 shadow-md backdrop-blur-xs">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-900" />
        <span>{navigating ? "Loading..." : "Syncing..."}</span>
      </div>
    </>
  );
}

export function GlobalLoadingIndicator() {
  return (
    <Suspense>
      <GlobalLoadingInner />
    </Suspense>
  );
}
