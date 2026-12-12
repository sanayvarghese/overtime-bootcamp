"use client";

import Link from "next/link";
import {
  Check,
  ChevronRight,
  Map as MapIcon,
  MapPin,
  Navigation,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconTile, ProgressBar } from "@/components/ui/iridescent";
import {
  CAMPUS_VENUES,
  getGoogleMapsDirectionsUrl,
} from "@/lib/campus-venues";
import { statusLabels, statusVariant } from "@/lib/carnival";
import type { StallStatus } from "@/lib/carnival-types";
import { useParticipantStalls } from "@/lib/use-participant-stalls";

const carnivalHub =
  CAMPUS_VENUES.find((v) => v.isCarnivalHub) ?? CAMPUS_VENUES[0];

export default function ParticipantCarnivalPage() {
  const { stalls, loading, error, completedCount, stallCounts } =
    useParticipantStalls();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            AI Career Carnival
          </h1>
          <p className="text-[13px] text-slate-500">
            All stalls are located at {carnivalHub.name} ({carnivalHub.osmBuilding}).
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Link href="/participant/map">
            <Button size="sm" variant="outline">
              <MapIcon className="h-4 w-4" />
              <span>Campus Map</span>
            </Button>
          </Link>
          <a
            href={getGoogleMapsDirectionsUrl(carnivalHub.lat, carnivalHub.lng)}
            target="_blank"
            rel="noreferrer"
          >
            <Button size="sm" variant="outline">
              <Navigation className="h-4 w-4" />
              <span>Directions</span>
            </Button>
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200/70 bg-rose-50/80 px-4 py-3 text-xs text-rose-700 backdrop-blur">
          {error}
        </div>
      )}

      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <IconTile tone="violet" size="sm">
            <Sparkles className="h-4 w-4" />
          </IconTile>
          <div>
            <p className="text-[13px] font-medium text-slate-900">
              {loading
                ? "Loading carnival stalls…"
                : `${completedCount} of ${stalls.length} stalls stamped`}
            </p>
            <p className="text-[11px] text-slate-500">
              {loading
                ? "Checking live stall availability"
                : `${stallCounts.open} Open · ${stallCounts.inSession} In session · ${stallCounts.closed} Closed`}
            </p>
          </div>
        </div>
        {!loading && (
          <ProgressBar
            value={completedCount}
            max={stalls.length}
            className="w-full sm:w-40"
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <MapPin className="h-3.5 w-3.5 text-[#7431c5]" />
          {carnivalHub.name} · {carnivalHub.osmBuilding}
        </span>
        <div className="flex flex-wrap gap-3">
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
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl bg-white/60"
            />
          ))}
        </div>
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
