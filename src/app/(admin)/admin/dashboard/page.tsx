import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  History,
  MapPin,
  Scale,
  Settings,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Store,
  Trophy,
  Users,
} from "lucide-react";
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
  IconTile,
  InstrumentPanel,
  StatCell,
} from "@/components/ui/iridescent";
import { cn } from "@/lib/utils";
import { requireRole } from "@/server/route-guard";
import { createAdminClient } from "@/server/supabase-admin";

export default async function AdminDashboardPage() {
  const session = await requireRole(["organiser"]);
  const admin = createAdminClient();

  const [
    { count: totalParticipants },
    { count: assignedPassports },
    { count: activeVolunteers },
    { count: pendingVolunteers },
    { data: stallStatuses },
    { count: submittedEvals },
    { data: phaseRow },
  ] = await Promise.all([
    admin.from("participants").select("*", { count: "exact", head: true }),
    admin
      .from("passport_assignments")
      .select("*", { count: "exact", head: true })
      .eq("status", "active"),
    admin
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "volunteer")
      .eq("is_active", true),
    admin
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "volunteer")
      .eq("is_active", false)
      .is("revoked_at", null),
    admin.from("stall_live_status").select("status"),
    admin
      .from("company_evaluations")
      .select("*", { count: "exact", head: true })
      .eq("status", "submitted"),
    admin
      .from("event_settings")
      .select("value")
      .eq("key", "sim_current_phase")
      .maybeSingle(),
  ]);

  const openStalls = (stallStatuses || []).filter(
    (s) => s.status === "open"
  ).length;
  const busyStalls = (stallStatuses || []).filter(
    (s) => s.status === "in_session"
  ).length;
  const currentPhase =
    typeof phaseRow?.value === "string" ? phaseRow.value : "Not started";

  const sections = [
    {
      title: "People & Passports",
      description: "People and passports.",
      items: [
        {
          href: "/admin/participants",
          label: "Participants",
          desc: "Directory & walk-in registration",
          icon: <Users className="h-4 w-4" />,
          tone: "violet" as const,
        },
        {
          href: "/admin/passports",
          label: "Passport Inventory",
          desc: "Available & assigned OVT26 IDs",
          icon: <CreditCard className="h-4 w-4" />,
          tone: "magenta" as const,
        },
        {
          href: "/admin/passport-history",
          label: "Passport History",
          desc: "Replacements & revoked logs",
          icon: <History className="h-4 w-4" />,
          tone: "holo" as const,
        },
        {
          href: "/admin/volunteers",
          label: "Volunteers & Roles",
          desc: "Assign stations & permissions",
          icon: <ShieldCheck className="h-4 w-4" />,
          tone: "sunset" as const,
        },
      ],
    },
    {
      title: "Corporate Simulation & Judging",
      description: "Teams and judging.",
      items: [
        {
          href: "/admin/team-randomizer",
          label: "Team Randomizer",
          desc: "5 companies x 6 departments",
          icon: <Shuffle className="h-4 w-4" />,
          tone: "violet" as const,
        },
        {
          href: "/admin/companies",
          label: "Companies & Links",
          desc: "Drive links, problem statement & execs",
          icon: <Building2 className="h-4 w-4" />,
          tone: "magenta" as const,
        },
        {
          href: "/admin/side-quests",
          label: "Side Quests",
          desc: "Manage Easy / Medium / Hard quests",
          icon: <Sparkles className="h-4 w-4" />,
          tone: "holo" as const,
        },
        {
          href: "/admin/judges",
          label: "Judges & Stage",
          desc: "Assign panels, public draw & timers",
          icon: <Scale className="h-4 w-4" />,
          tone: "sunset" as const,
        },
      ],
    },
    {
      title: "Operations, Map & Liveboard",
      description: "Operations and rankings.",
      items: [
        {
          href: "/admin/leaderboards",
          label: "Master Liveboard",
          desc: "Live individual & company ranks + CSV",
          icon: <Trophy className="h-4 w-4" />,
          tone: "violet" as const,
        },
        {
          href: "/admin/stalls",
          label: "Carnival Stalls",
          desc: "Configure 13 AI role stalls",
          icon: <Store className="h-4 w-4" />,
          tone: "magenta" as const,
        },
        {
          href: "/admin/map-editor",
          label: "Campus Map Editor",
          desc: "Tap-to-place stall & venue pins",
          icon: <MapPin className="h-4 w-4" />,
          tone: "holo" as const,
        },
        {
          href: "/admin/activities",
          label: "Activities & Schedule",
          desc: "Treasure Hunt, Talent Show & 3-day timeline",
          icon: <Activity className="h-4 w-4" />,
          tone: "sunset" as const,
        },
      ],
    },
    {
      title: "Governance & Finalisation",
      description: "Governance and config.",
      items: [
        {
          href: "/admin/scoring",
          label: "Score Overrides",
          desc: "Correct or revoke score entries",
          icon: <ClipboardCheck className="h-4 w-4" />,
          tone: "violet" as const,
        },
        {
          href: "/admin/certificates",
          label: "Certificates",
          desc: "Eligibility review & CSV export",
          icon: <Award className="h-4 w-4" />,
          tone: "magenta" as const,
        },
        {
          href: "/admin/audit-logs",
          label: "Audit Logs",
          desc: "Immutable operational history",
          icon: <FileText className="h-4 w-4" />,
          tone: "holo" as const,
        },
        {
          href: "/admin/settings",
          label: "Settings & Sponsors",
          desc: "Rules, sponsors & problem statement",
          icon: <Settings className="h-4 w-4" />,
          tone: "sunset" as const,
        },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <section className="reveal relative overflow-hidden rounded-3xl border border-white/70 bg-white/70 p-5 shadow-[var(--shadow-ambient)] backdrop-blur-xl sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,.18),transparent_65%)] blur-2xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Organiser access</Badge>
              <Badge variant="secondary">
                Phase · {currentPhase}
              </Badge>
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Control Center
              </h1>
              <p className="mt-0.5 text-[13px] text-slate-500">
                Signed in as {session.fullName}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/admin/leaderboards">
                <Button size="sm">
                  Master liveboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href="/admin/participants">
                <Button size="sm" variant="outline">
                  Participants
                </Button>
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ChromeOrb size={64} className="sm:hidden" />
            <ChromeOrb size={92} className="hidden sm:block" />
          </div>
        </div>
      </section>

      <InstrumentPanel className="reveal [--reveal-delay:60ms]">
        <StatCell
          icon={<CreditCard className="h-4 w-4" />}
          tone="violet"
          label="Passports"
          value={`${assignedPassports ?? 0} / ${totalParticipants ?? 0}`}
          sub="Assigned / registered"
          progress={assignedPassports ?? 0}
          progressMax={totalParticipants ?? 0}
        />
        <StatCell
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="magenta"
          label="Volunteers"
          value={activeVolunteers ?? 0}
          sub="Active staff"
        />
        <StatCell
          icon={<Store className="h-4 w-4" />}
          tone="sunset"
          label="Stalls"
          value={`${openStalls} / ${busyStalls}`}
          sub="Open / busy"
        />
        <StatCell
          icon={<Scale className="h-4 w-4" />}
          tone="holo"
          label="Evaluations"
          value={submittedEvals ?? 0}
          sub="Submitted"
        />
      </InstrumentPanel>

      {(pendingVolunteers ?? 0) > 0 && (
        <Card className="reveal border-amber-200/70 bg-amber-50/70 [--reveal-delay:100ms]">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex items-start gap-3">
              <IconTile tone="sunset" size="sm">
                <ShieldCheck className="h-4 w-4" />
              </IconTile>
              <div>
                <CardTitle className="text-amber-900">
                  {pendingVolunteers} pending volunteer{" "}
                  {pendingVolunteers === 1 ? "request" : "requests"}
                </CardTitle>
                <CardDescription className="text-amber-800">
                  Waiting for approval and roles.
                </CardDescription>
              </div>
            </div>
            <Link href="/admin/volunteers">
              <Button size="sm">
                Review &amp; approve
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
        </Card>
      )}

      <Card className="reveal [--reveal-delay:180ms]">
        <CardHeader className="pb-3">
          <CardTitle>Operations directory</CardTitle>
          <CardDescription>
            All control rooms.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {sections.map((section, sectionIndex) => (
            <div
              key={section.title}
              className={cn(
                "space-y-3",
                sectionIndex >= 2 && "border-t border-violet-900/5 pt-5"
              )}
            >
              <div>
                <p className="font-display text-[13px] font-semibold text-slate-900">
                  {section.title}
                </p>
                <p className="text-[11px] leading-snug text-slate-500">
                  {section.description}
                </p>
              </div>
              <div className="grid gap-1">
                {section.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-start gap-2.5 rounded-xl border border-transparent p-2.5 transition-all hover:border-violet-200/60 hover:bg-white/70"
                  >
                    <IconTile tone={item.tone} size="sm">
                      {item.icon}
                    </IconTile>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-[13px] font-medium text-slate-900">
                        {item.label}
                        <ArrowRight className="h-3 w-3 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                      </p>
                      <p className="text-[11px] leading-snug text-slate-500">
                        {item.desc}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
