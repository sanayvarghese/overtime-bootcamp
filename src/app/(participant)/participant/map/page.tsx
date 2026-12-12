"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Calendar,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Store,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  CAMPUS_VENUES,
  type DayFilter,
  getGoogleMapsDirectionsUrl,
  getVenueScheduleForDay,
  venueMatchesDay,
} from "@/lib/campus-venues";
import { useParticipantStalls } from "@/lib/use-participant-stalls";
import { cn } from "@/lib/utils";

const CampusOsmMap = dynamic(
  () => import("@/components/map/campus-osm-map"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[420px] w-full animate-pulse rounded-xl bg-slate-100 sm:h-[480px]" />
    ),
  }
);

const DAY_FILTERS: { id: DayFilter; label: string }[] = [
  { id: "all", label: "All Days" },
  { id: "Friday", label: "Friday" },
  { id: "Saturday", label: "Saturday" },
  { id: "Sunday", label: "Sunday" },
];

export default function ParticipantMapPage() {
  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [selectedVenueId, setSelectedVenueId] = useState<string>("new-canteen");
  const { stalls, loading: stallsLoading, stallCounts } =
    useParticipantStalls();

  const visibleVenues = useMemo(
    () => CAMPUS_VENUES.filter((v) => venueMatchesDay(v, dayFilter)),
    [dayFilter]
  );

  const selectedVenue = useMemo(() => {
    const found = visibleVenues.find((v) => v.id === selectedVenueId);
    return found ?? visibleVenues[0] ?? CAMPUS_VENUES[0];
  }, [visibleVenues, selectedVenueId]);

  function handleDayFilterChange(nextDay: DayFilter) {
    setDayFilter(nextDay);
    const matching = CAMPUS_VENUES.filter((v) => venueMatchesDay(v, nextDay));
    if (matching.length > 0 && !matching.some((v) => v.id === selectedVenueId)) {
      setSelectedVenueId(matching[0].id);
    }
  }

  const selectedSchedule = useMemo(
    () => getVenueScheduleForDay(selectedVenue, dayFilter),
    [selectedVenue, dayFilter]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900">
            Campus Map &amp; Venues
          </h1>
          <p className="text-[13px] text-slate-500">
            RSET campus venues, 3-day schedule, and Google Maps directions.
          </p>
        </div>

        <Link href="/participant/carnival">
          <Button size="sm" variant="outline">
            <Store className="h-4 w-4" />
            <span>Carnival Stalls</span>
          </Button>
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {DAY_FILTERS.map((day) => (
              <Button
                key={day.id}
                size="sm"
                variant={dayFilter === day.id ? "default" : "outline"}
                onClick={() => handleDayFilterChange(day.id)}
                className="h-8 text-xs"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>{day.label}</span>
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#492074]" />
              Carnival Stalls (New Canteen)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
              Halls
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
              Old Canteen
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              Grounds
            </span>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardContent className="p-3">
              <CampusOsmMap
                venues={visibleVenues}
                selectedVenueId={selectedVenue.id}
                onSelectVenue={setSelectedVenueId}
                className="h-[400px] w-full sm:h-[470px]"
              />
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-5">
            <Card>
              <CardContent className="p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        {selectedVenue.name}
                      </h2>
                      {selectedVenue.isCarnivalHub && (
                        <Badge variant="default">All Stalls</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#7431c5]" />
                      <span>{selectedVenue.osmBuilding}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={getGoogleMapsDirectionsUrl(
                        selectedVenue.lat,
                        selectedVenue.lng
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#492074] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#3a195e]"
                    >
                      <Navigation className="h-3 w-3" />
                      <span>Directions</span>
                    </a>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${selectedVenue.lat}&mlon=${selectedVenue.lng}#map=19/${selectedVenue.lat}/${selectedVenue.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <span>OSM</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                <p className="text-[12.5px] leading-relaxed text-slate-600">
                  {selectedVenue.description}
                </p>

                {selectedVenue.isCarnivalHub && (
                  <div className="rounded-xl border border-violet-200/70 bg-violet-50/60 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-900">
                        <Store className="h-3.5 w-3.5 text-[#7431c5]" />
                        AI Career Carnival
                        {!stallsLoading ? ` (${stalls.length} Stalls)` : ""}
                      </span>
                      <Link href="/participant/carnival">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-[11px]"
                        >
                          Open Stalls
                        </Button>
                      </Link>
                    </div>
                    {!stallsLoading && (
                      <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-emerald-600" />
                          {stallCounts.open} Open
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                          {stallCounts.inSession} In session
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-slate-400" />
                          {stallCounts.closed} Closed
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Schedule at this venue
                  </p>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {selectedSchedule.map((item, idx) => (
                      <div
                        key={`${item.day}-${item.time}-${idx}`}
                        className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-semibold text-[#7431c5]">
                            {item.day}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="h-3 w-3" />
                            {item.time}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12.5px] font-medium text-slate-900">
                          {item.title}
                        </p>
                        {item.note && (
                          <p className="text-[11px] text-slate-500">
                            {item.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-3">
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Campus Venues ({visibleVenues.length})
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
                  {visibleVenues.map((venue) => {
                    const active = venue.id === selectedVenue.id;
                    return (
                      <div
                        key={venue.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors",
                          active
                            ? "border-[#7431c5]/40 bg-violet-50/70 text-slate-900"
                            : "border-transparent bg-white/60 text-slate-700 hover:border-slate-200 hover:bg-white"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedVenueId(venue.id)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold">
                              {venue.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {venue.osmBuilding}
                            </p>
                          </div>
                          <ChevronRight
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 text-slate-400",
                              active && "text-[#7431c5]"
                            )}
                          />
                        </button>
                        <a
                          href={getGoogleMapsDirectionsUrl(venue.lat, venue.lng)}
                          target="_blank"
                          rel="noreferrer"
                          title={`Directions to ${venue.name}`}
                          aria-label={`Google Maps directions to ${venue.name}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition-colors hover:border-[#7431c5]/40 hover:text-[#7431c5]"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
