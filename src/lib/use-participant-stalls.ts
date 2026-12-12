"use client";

import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { ParticipantStall, StallStatus } from "@/lib/carnival-types";

export function useParticipantStalls() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  const {
    data: stalls = [],
    isLoading: loading,
    error: queryError,
  } = useQuery<ParticipantStall[]>({
    queryKey: ["participant-stalls"],
    queryFn: async () => {
      const res = await fetch("/api/participant/stalls");
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Failed to load the carnival.");
      }
      return json.stalls as ParticipantStall[];
    },
    staleTime: 60 * 1000,
  });

  const error =
    stalls.length === 0 && queryError instanceof Error
      ? queryError.message
      : null;

  const completedCount = useMemo(
    () => stalls.filter((stall) => stall.completed).length,
    [stalls]
  );

  const stallCounts = useMemo(() => {
    let open = 0;
    let inSession = 0;
    let closed = 0;
    for (const stall of stalls) {
      const s = stall.stall_live_status?.status || "closed";
      if (s === "open") open += 1;
      else if (s === "in_session") inSession += 1;
      else closed += 1;
    }
    return { open, inSession, closed };
  }, [stalls]);

  async function refreshStatuses() {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const { data } = await supabase
      .from("stall_live_status")
      .select("stall_id, status, next_batch_at");
    if (!data) return;

    const statusByStall = new Map(
      (
        data as {
          stall_id: string;
          status: StallStatus;
          next_batch_at: string | null;
        }[]
      ).map((row) => [row.stall_id, row])
    );

    queryClient.setQueryData<ParticipantStall[]>(
      ["participant-stalls"],
      (prev) =>
        (prev ?? []).map((stall) => {
          const next = statusByStall.get(stall.id);
          return next
            ? {
                ...stall,
                stall_live_status: {
                  status: next.status,
                  next_batch_at: next.next_batch_at,
                },
              }
            : stall;
        })
    );
  }

  useEffect(() => {
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    function startPolling() {
      if (pollTimer) return;
      pollTimer = setInterval(() => {
        if (
          document.visibilityState === "visible" &&
          (typeof navigator === "undefined" || navigator.onLine)
        ) {
          void refreshStatuses();
        }
      }, 20_000);
    }

    async function init() {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const { data: modeRow } = await supabase
        .from("event_settings")
        .select("value")
        .eq("key", "map_sync_mode")
        .maybeSingle();

      const mode = modeRow?.value === "polling" ? "polling" : "realtime";
      if (mode === "polling") {
        startPolling();
        return;
      }

      channel = supabase
        .channel(`stall-status-live-${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "stall_live_status" },
          () => {
            void refreshStatuses();
          }
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            startPolling();
          }
        });
    }

    void init();

    return () => {
      if (pollTimer) clearInterval(pollTimer);
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { stalls, loading, error, completedCount, stallCounts };
}
