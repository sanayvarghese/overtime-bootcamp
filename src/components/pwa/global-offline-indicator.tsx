"use client";

import { useEffect, useRef, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";

export function GlobalOfflineIndicator() {
  const [online, setOnline] = useState(true);
  const [justReconnected, setJustReconnected] = useState(false);
  const wasOfflineRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const initialOnline = navigator.onLine;
      setOnline(initialOnline);
      wasOfflineRef.current = !initialOnline;
    }

    function handleOffline() {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      wasOfflineRef.current = true;
      setJustReconnected(false);
      setOnline(false);
    }

    function handleOnline() {
      setOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setJustReconnected(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setJustReconnected(false);
        }, 2500);
      }
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (online && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 pointer-events-none"
    >
      {!online ? (
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50/95 px-3.5 py-1.5 text-xs font-medium text-amber-900 shadow-lg backdrop-blur-md">
          <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" />
          <span>You are offline</span>
        </div>
      ) : (
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50/95 px-3.5 py-1.5 text-xs font-medium text-emerald-900 shadow-lg backdrop-blur-md">
          <Wifi className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span>Back online</span>
        </div>
      )}
    </div>
  );
}
