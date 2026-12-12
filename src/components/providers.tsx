"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { GlobalLoadingIndicator } from "@/components/pwa/global-loading-indicator";
import { GlobalOfflineIndicator } from "@/components/pwa/global-offline-indicator";
import { PwaInstallProvider } from "@/components/pwa/pwa-install-context";
import { createClient } from "@/lib/supabase/client";
import {
  clearAllUserOfflineCaches,
  persistQueryClientState,
  restoreQueryClientState,
} from "@/lib/query-persistence";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            networkMode: "offlineFirst",
            staleTime: 60 * 1000,
            gcTime: 24 * 60 * 60 * 1000,
            refetchOnWindowFocus: false,
            refetchOnReconnect: true,
            retry: (failureCount) => {
              if (typeof navigator !== "undefined" && !navigator.onLine) {
                return false;
              }
              return failureCount < 1;
            },
          },
        },
      })
  );

  const activeUserIdRef = useRef<string | null>(null);
  const restoredForUserRef = useRef<string | null>(null);
  const clearedAnonymousRef = useRef(false);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    async function handleUserSession(userId: string | null) {
      if (!mounted) return;
      const prevUserId = activeUserIdRef.current;

      if (!userId) {
        activeUserIdRef.current = null;
        restoredForUserRef.current = null;
        if (prevUserId || !clearedAnonymousRef.current) {
          clearedAnonymousRef.current = true;
          await clearAllUserOfflineCaches(queryClient);
        }
        return;
      }

      clearedAnonymousRef.current = false;

      if (prevUserId && prevUserId !== userId) {
        restoredForUserRef.current = null;
        await clearAllUserOfflineCaches(queryClient);
      }

      activeUserIdRef.current = userId;
      if (restoredForUserRef.current !== userId) {
        restoredForUserRef.current = userId;
        await restoreQueryClientState(queryClient, userId);
      }
    }

    function flushPendingPersist() {
      const userId = activeUserIdRef.current;
      if (!userId || !persistTimerRef.current) return;
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
      void persistQueryClientState(queryClient, userId);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        flushPendingPersist();
      }
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        void handleUserSession(data.session?.user?.id ?? null);
      })
      .catch(() => {});

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        void handleUserSession(null);
      } else if (session?.user?.id) {
        void handleUserSession(session.user.id);
      }
    });

    const unsubscribeCache = queryClient.getQueryCache().subscribe((event) => {
      const userId = activeUserIdRef.current;
      if (!userId) return;
      if (
        event.type === "updated" &&
        event.action.type === "success"
      ) {
        if (persistTimerRef.current) {
          clearTimeout(persistTimerRef.current);
        }
        persistTimerRef.current = setTimeout(() => {
          persistTimerRef.current = null;
          void persistQueryClientState(queryClient, userId);
        }, 400);
      }
    });

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", flushPendingPersist);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      unsubscribeCache();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", flushPendingPersist);
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current);
      }
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <PwaInstallProvider>
        <GlobalLoadingIndicator />
        <GlobalOfflineIndicator />
        {children}
      </PwaInstallProvider>
    </QueryClientProvider>
  );
}
