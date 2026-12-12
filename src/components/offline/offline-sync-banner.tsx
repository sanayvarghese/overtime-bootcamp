"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  OFFLINE_QUEUE_EVENT,
  listOfflineActions,
  removeOfflineAction,
  updateOfflineAction,
  type OfflineAction,
} from "@/lib/offline-queue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function OfflineSyncBanner() {
  const supabase = createClient();
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(true);
  const [actions, setActions] = useState<OfflineAction[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const syncingRef = useRef(false);
  const userIdRef = useRef<string | null>(null);

  async function resolveUserId(): Promise<string | null> {
    if (userIdRef.current) return userIdRef.current;
    try {
      const { data } = await supabase.auth.getSession();
      userIdRef.current = data.session?.user?.id ?? null;
    } catch {
      userIdRef.current = null;
    }
    return userIdRef.current;
  }

  async function refreshList() {
    const uid = await resolveUserId();
    const list = await listOfflineActions(uid);
    setActions(list);
  }

  async function syncNow() {
    if (!navigator.onLine || syncingRef.current) return;
    const uid = await resolveUserId();
    if (!uid) return;
    syncingRef.current = true;
    setSyncing(true);
    setSyncNotice(null);
    let skippedDuplicates = 0;
    try {
      const list = await listOfflineActions(uid);
      for (const item of list) {
        if (item.status === "synced") {
          await removeOfflineAction(item.id);
          continue;
        }
        const { data, error } = await supabase.rpc(item.rpcName, {
          ...item.params,
          p_idempotency_key: item.id,
        });
        if (error) {
          await updateOfflineAction({
            ...item,
            status: "failed",
            attempts: item.attempts + 1,
            lastError: error.message,
          });
        } else if (data?.ok === false && !data?.duplicate) {
          await updateOfflineAction({
            ...item,
            status: "failed",
            attempts: item.attempts + 1,
            lastError: data.message || "Rejected by server",
          });
        } else {
          if (data?.duplicate) {
            skippedDuplicates += 1;
          }
          await removeOfflineAction(item.id);
        }
      }
      if (skippedDuplicates > 0) {
        setSyncNotice(
          `${skippedDuplicates} queued ${skippedDuplicates === 1 ? "action" : "actions"} skipped (already recorded by another volunteer).`
        );
      }
      await refreshList();
      await queryClient.invalidateQueries();
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }

  useEffect(() => {
    setOnline(navigator.onLine);
    void refreshList();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      userIdRef.current = session?.user?.id ?? null;
      void refreshList();
    });

    const handleOnline = () => {
      setOnline(true);
      void syncNow();
    };
    const handleOffline = () => setOnline(false);

    const handleQueueChanged = () => {
      void refreshList();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, handleQueueChanged);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, handleQueueChanged);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (online && actions.length === 0 && !syncNotice) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/70 bg-amber-50/80 px-4 py-2.5 text-[12px] text-amber-900 shadow-[var(--shadow-ambient)] backdrop-blur-xl">
      <div className="flex items-center gap-2">
        {online ? (
          <Wifi className="h-4 w-4 text-emerald-700" />
        ) : (
          <CloudOff className="h-4 w-4 text-amber-700" />
        )}
        <span className="font-medium">
          {online
            ? "Back online"
            : "Offline mode — showing last saved data; actions queue locally"}
        </span>
        {actions.length > 0 && (
          <Badge variant="warning">{actions.length} pending</Badge>
        )}
        {syncNotice && (
          <span className="text-amber-800">{syncNotice}</span>
        )}
      </div>
      {online && actions.length > 0 && (
        <Button size="sm" variant="outline" onClick={syncNow} disabled={syncing}>
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{syncing ? "Syncing..." : "Sync now"}</span>
        </Button>
      )}
    </div>
  );
}
