"use client";

import { useEffect, useState } from "react";
import { CloudOff, RefreshCw, Wifi } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  listOfflineActions,
  removeOfflineAction,
  updateOfflineAction,
  type OfflineAction,
} from "@/lib/offline-queue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function OfflineSyncBanner() {
  const supabase = createClient();
  const [online, setOnline] = useState(true);
  const [actions, setActions] = useState<OfflineAction[]>([]);
  const [syncing, setSyncing] = useState(false);

  async function refreshList() {
    const list = await listOfflineActions();
    setActions(list);
  }

  async function syncNow() {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);
    try {
      const list = await listOfflineActions();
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
          await removeOfflineAction(item.id);
        }
      }
      await refreshList();
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    setOnline(navigator.onLine);
    refreshList();

    const handleOnline = () => {
      setOnline(true);
      syncNow();
    };
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (online && actions.length === 0) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/70 bg-amber-50/80 px-4 py-2.5 text-[12px] text-amber-900 shadow-[var(--shadow-ambient)] backdrop-blur-xl">
      <div className="flex items-center gap-2">
        {online ? (
          <Wifi className="h-4 w-4 text-emerald-700" />
        ) : (
          <CloudOff className="h-4 w-4 text-amber-700" />
        )}
        <span className="font-medium">
          {online ? "Back online" : "Offline mode — actions will queue locally"}
        </span>
        {actions.length > 0 && (
          <Badge variant="warning">{actions.length} pending</Badge>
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
