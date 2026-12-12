"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  Navigation,
  Trophy,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CAMPUS_VENUES,
  getGoogleMapsDirectionsUrl,
} from "@/lib/campus-venues";
import { ChangePasswordCard } from "@/components/participant/change-password-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChromeOrb,
  InstrumentPanel,
  ProgressBar,
  StatCell,
} from "@/components/ui/iridescent";

export interface DashboardData {
  participant: {
    id: string;
    full_name: string;
    registration_id: string;
    current_passport: string | null;
    college: string | null;
  };
  standing: {
    total_points: number;
    rank: number;
    total_participants: number;
  };
  certificate: {
    required_workshops: number;
    verified_count: number;
    pending_count: number;
    status: "eligible" | "pending_verification" | "not_yet_eligible";
  };
  workshops: {
    id: string;
    code: string;
    title: string;
    description: string | null;
    resource_person: string | null;
    venue: string | null;
    starts_at: string | null;
    points: number;
    enrolled: boolean;
    attendance_status: "verified" | "pending" | "not_attended";
  }[];
  carnival: {
    completed_stalls: number;
    total_stalls: number;
    total_points: number;
  };
  company: {
    id: string;
    code: string;
    name: string;
    department_name: string;
    executives: { role: string; full_name: string }[];
  } | null;
  sponsors: {
    id: string;
    name: string;
    tier_label: string | null;
    logo_url: string | null;
    target_url: string | null;
  }[];
}

export default function ParticipantDashboardPage() {
  const supabase = createClient();

  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ["participant-dashboard"],
    queryFn: async () => {
      const { data: rpcData, error: rpcErr } =
        await supabase.rpc("get_my_dashboard");
      if (rpcErr) throw new Error(rpcErr.message);
      return rpcData as DashboardData;
    },
    refetchInterval: 45_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-3xl bg-white/60" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-white/60"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-200/70 bg-rose-50/80 p-4 text-sm text-rose-700 backdrop-blur">
        {error instanceof Error ? error.message : "Failed to load dashboard."}
      </div>
    );
  }

  const certLabel =
    data.certificate.status === "eligible"
      ? "Certificate eligible"
      : data.certificate.status === "pending_verification"
        ? "Pending verification"
        : "Not yet eligible";

  const certVariant =
    data.certificate.status === "eligible"
      ? "success"
      : data.certificate.status === "pending_verification"
        ? "warning"
        : "secondary";

  return (
    <div className="space-y-5">
      {/* Identity + standing */}
      <section className="glass-card corner-bracket reveal relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(178,136,237,0.18),transparent_65%)] blur-2xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <ul className="portal-meta">
              <li className="portal-date">
                {data.participant.current_passport || "No Passport"}
              </li>
              <li>
                Rank #{data.standing.rank} of {data.standing.total_participants}
              </li>
            </ul>
            <div>
              <h1 className="font-editorial text-2xl font-bold tracking-[-0.03em] text-[#16141f] sm:text-[1.85rem]">
                {data.participant.full_name}
              </h1>
              <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#5a566b]">
                {data.participant.college ||
                  data.participant.registration_id}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/participant/passport">
                <Button size="sm">
                  Open passport
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href="/participant/workshops">
                <Button size="sm" variant="outline">
                  Workshops
                </Button>
              </Link>
              <Link href="/participant/map">
                <Button size="sm" variant="outline">
                  <MapIcon className="h-3.5 w-3.5" />
                  Campus map
                </Button>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-5">
            <ChromeOrb size={60} className="sm:hidden" />
            <ChromeOrb size={86} className="hidden sm:block" />
            <div>
              <p className="font-numeral text-3xl font-semibold leading-none tracking-[-0.05em] text-[#16141f] sm:text-4xl">
                {data.standing.total_points}
                <span className="ml-1.5 font-mono text-xs font-medium uppercase tracking-[0.12em] text-[#5a566b]">
                  pts
                </span>
              </p>
              <p className="mt-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#5a566b]">
                Individual standing
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Instrument row */}
      <InstrumentPanel className="reveal [--reveal-delay:60ms]">
        <StatCell
          icon={<Trophy className="h-4 w-4" />}
          tone="violet"
          label="Points"
          value={data.standing.total_points}
          sub={`Rank #${data.standing.rank} of ${data.standing.total_participants}`}
        />
        <StatCell
          icon={<BookOpen className="h-4 w-4" />}
          tone="magenta"
          label="Workshops"
          value={`${data.certificate.verified_count} / ${data.certificate.required_workshops}`}
          sub={certLabel}
          progress={data.certificate.verified_count}
          progressMax={data.certificate.required_workshops}
        />
        <StatCell
          icon={<Award className="h-4 w-4" />}
          tone="sunset"
          label="Carnival"
          value={`${data.carnival.completed_stalls} / ${data.carnival.total_stalls}`}
          sub={`${data.carnival.total_points} pts at stalls`}
          progress={data.carnival.completed_stalls}
          progressMax={data.carnival.total_stalls}
        />
        <StatCell
          icon={<Building2 className="h-4 w-4" />}
          tone="holo"
          label="Company"
          value={
            <span className="block truncate text-[15px]">
              {data.company ? data.company.name : "Unassigned"}
            </span>
          }
          sub={
            data.company
              ? data.company.department_name
              : "Assigned before simulation"
          }
        />
      </InstrumentPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="reveal [--reveal-delay:120ms]">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Workshops</CardTitle>
              <CardDescription>
                {data.certificate.required_workshops} workshops unlock your
                certificate.
              </CardDescription>
            </div>
            <Link href="/participant/workshops">
              <Button variant="outline" size="sm">
                View all
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex items-center gap-3">
              <ProgressBar
                value={data.certificate.verified_count}
                max={data.certificate.required_workshops}
                className="flex-1"
              />
              <Badge variant={certVariant}>{certLabel}</Badge>
            </div>
            <div className="divide-y divide-violet-900/5">
              {data.workshops.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {w.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {w.venue || "TBD"} · {w.resource_person || "Articon"}
                    </p>
                  </div>
                  {w.attendance_status === "verified" ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" />
                      Attended
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <Clock className="h-3 w-3" />
                      Pending
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="reveal [--reveal-delay:180ms]">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Company &amp; Leadership</CardTitle>
              <CardDescription>
                Your company and executives.
              </CardDescription>
            </div>
            <Link href="/participant/company">
              <Button variant="outline" size="sm">
                Open
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.company ? (
              <div className="space-y-4 text-sm">
                <div className="flex items-center gap-3">
                  <span className="bg-grad-primary flex h-11 min-w-11 items-center justify-center rounded-2xl px-3 font-display text-[11px] font-semibold tracking-wide text-white shadow-[0_10px_22px_-10px_rgba(124,58,237,.7)]">
                    {data.company.code}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">
                      {data.company.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {data.company.department_name}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {data.company.executives.length > 0 ? (
                    data.company.executives.map((ex) => (
                      <Badge key={ex.role} variant="secondary">
                        {ex.role}: {ex.full_name}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-[12px] text-slate-500">
                      Executives pending.
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-slate-500">
                No company assigned yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="reveal [--reveal-delay:210ms]">
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Campus Map &amp; Venues</CardTitle>
            <CardDescription>
              RSET event locations and Google Maps directions.
            </CardDescription>
          </div>
          <Link href="/participant/map">
            <Button variant="outline" size="sm">
              <MapIcon className="h-3.5 w-3.5" />
              Open map
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPUS_VENUES.map((venue) => (
              <div
                key={venue.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-violet-200/60 bg-white/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-slate-900">
                    {venue.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0 text-[#7431c5]" />
                    <span className="truncate">{venue.osmBuilding}</span>
                  </p>
                </div>
                <a
                  href={getGoogleMapsDirectionsUrl(venue.lat, venue.lng)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#7431c5]/40 hover:text-[#7431c5]"
                >
                  <Navigation className="h-3 w-3" />
                  <span>Directions</span>
                </a>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {data.sponsors.length > 0 && (
        <Card className="reveal [--reveal-delay:240ms]">
          <CardHeader className="pb-2">
            <CardDescription>Partners</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            {data.sponsors.map((s) => (
              <a
                key={s.id}
                href={s.target_url || "#"}
                target={s.target_url ? "_blank" : undefined}
                rel="noreferrer"
                className="flex items-center gap-2 rounded-xl border border-violet-200/60 bg-white/60 px-3 py-2 text-[13px] transition-colors hover:border-violet-300 hover:bg-white"
              >
                <span className="font-medium text-slate-900">{s.name}</span>
                {s.tier_label && (
                  <Badge variant="secondary">{s.tier_label}</Badge>
                )}
                {s.target_url && (
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                )}
              </a>
            ))}
          </CardContent>
        </Card>
      )}

      <div id="settings" className="scroll-mt-24">
        <ChangePasswordCard />
      </div>
    </div>
  );
}
