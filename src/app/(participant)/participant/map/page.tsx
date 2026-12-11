"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  List,
  Map as MapIcon,
  MapPin,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconTile, ProgressBar } from "@/components/ui/iridescent";
import { pinColors, statusLabels, statusVariant } from "@/lib/carnival";
import type {
  MapPinItem,
  ParticipantStall,
  StallStatus,
} from "@/lib/carnival-types";
import { cn } from "@/lib/utils";

export default function ParticipantCarnivalPage() {
  const supabase = createClient();
  const [view, setView] = useState<"map" | "list">("map");
  const [pins, setPins] = useState<MapPinItem[]>([]);
  const [stalls, setStalls] = useState<ParticipantStall[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const stallMap = useMemo(
    () => new Map(stalls.map((stall) => [stall.id, stall])),
    [stalls]
  );
  const completedCount = stalls.filter((stall) => stall.completed).length;

  async function refreshStatuses() {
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

    setStalls((prev) =>
      prev.map((stall) => {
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
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/participant/stalls");
        const json = await res.json();
        if (!res.ok || !json.ok) {
          throw new Error(json.error || "Failed to load the carnival.");
        }
        if (cancelled) return;
        setStalls(json.stalls as ParticipantStall[]);
        setPins(json.pins as MapPinItem[]);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load the carnival."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    function startPolling() {
      if (pollTimer) return;
      pollTimer = setInterval(() => {
        if (document.visibilityState === "visible") {
          refreshStatuses();
        }
      }, 20_000);
    }

    async function init() {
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
            refreshStatuses();
          }
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            startPolling();
          }
        });
    }

    init();

    return () => {
      if (pollTimer) clearInterval(pollTimer);
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-56 animate-pulse rounded-xl bg-white/60" />
        <div className="h-[420px] animate-pulse rounded-2xl bg-white/60" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200/70 bg-rose-50/80 p-4 text-sm text-rose-700 backdrop-blur">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            AI Career Carnival
          </h1>
          <p className="text-[13px] text-slate-500">
            Find a stall, meet the team, and check your progress.
          </p>
        </div>

        <div className="flex gap-1">
          <Button
            size="sm"
            variant={view === "map" ? "default" : "outline"}
            onClick={() => setView("map")}
          >
            <MapIcon className="h-4 w-4" />
            <span>Map</span>
          </Button>
          <Button
            size="sm"
            variant={view === "list" ? "default" : "outline"}
            onClick={() => setView("list")}
          >
            <List className="h-4 w-4" />
            <span>Directory</span>
          </Button>
        </div>
      </div>

      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <IconTile tone="violet" size="sm">
            <Sparkles className="h-4 w-4" />
          </IconTile>
          <div>
            <p className="text-[13px] font-medium text-slate-900">
              {completedCount} of {stalls.length} stalls stamped
            </p>
            <p className="text-[11px] text-slate-500">
              Complete a stall challenge to earn its stamp.
            </p>
          </div>
        </div>
        <ProgressBar
          value={completedCount}
          max={stalls.length}
          className="w-full sm:w-40"
        />
      </div>

      <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          Open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          In session
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
          Closed
        </span>
      </div>

      {view === "map" ? (
        <Card>
          <CardContent className="p-3">
            <div className="relative h-[420px] w-full overflow-hidden rounded-xl border border-violet-200/60 bg-violet-50/40 bg-[radial-gradient(rgba(124,58,237,.18)_1px,transparent_1px)] [background-size:20px_20px] sm:h-[480px]">
              {pins.map((pin) => {
                const stall = pin.stall_id
                  ? stallMap.get(pin.stall_id)
                  : null;
                const status: StallStatus =
                  stall?.stall_live_status?.status || "closed";
                const pinClass = cn(
                  "-translate-y-1/2 absolute flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[11px] font-semibold shadow-sm transition-transform hover:scale-105",
                  stall ? "-translate-x-1/2" : "translate-x-0",
                  stall
                    ? pinColors[status]
                    : "bg-slate-800 border-slate-200 text-white"
                );
                const pinStyle = {
                  left: stall
                    ? `clamp(8%, ${pin.x_percent}%, 92%)`
                    : `clamp(4%, ${pin.x_percent}%, 96%)`,
                  top: `clamp(8%, ${pin.y_percent}%, 92%)`,
                };

                if (!stall) {
                  return (
                    <span
                      key={pin.id}
                      style={pinStyle}
                      className={pinClass}
                    >
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{pin.label}</span>
                    </span>
                  );
                }

                return (
                  <Link
                    key={pin.id}
                    href={`/participant/carnival/stall/${stall.id}`}
                    style={pinStyle}
                    className={pinClass}
                  >
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{stall.stall_number}</span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stalls.map((stall) => {
            const status: StallStatus =
              stall.stall_live_status?.status || "closed";
            return (
              <Link
                key={stall.id}
                href={`/participant/carnival/stall/${stall.id}`}
                className="group glass-card lift rounded-2xl p-4 text-left"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-violet-50 text-[11px] font-semibold text-violet-700">
                      {String(stall.stall_number).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-slate-900">
                        {stall.role_title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {stall.volunteers.length > 0
                          ? `${stall.volunteers.length} volunteer${stall.volunteers.length === 1 ? "" : "s"}`
                          : "Volunteers pending"}
                      </p>
                    </div>
                  </div>
                  <Badge variant={statusVariant(status)}>
                    {statusLabels[status]}
                  </Badge>
                </div>
                {stall.description && (
                  <p className="mt-3 line-clamp-2 text-[11.5px] leading-relaxed text-slate-500">
                    {stall.description}
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between">
                  {stall.completed ? (
                    <Badge variant="success">
                      <Check className="h-3 w-3" />
                      Stamped
                    </Badge>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      Not visited
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-700">
                    Details
                    <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
