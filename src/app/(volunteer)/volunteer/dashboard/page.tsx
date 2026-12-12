import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookCheck,
  Building2,
  ClipboardCheck,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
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
import { requireRole } from "@/server/route-guard";
import { createAdminClient } from "@/server/supabase-admin";
import type { VolunteerPermission } from "@/lib/types";

export default async function VolunteerDashboardPage() {
  const session = await requireRole(["volunteer", "organiser"]);
  const admin = createAdminClient();

  const isOrganiser =
    session.role === "organiser" ||
    session.volunteerPermissions.includes("organising");

  const can = (perm: VolunteerPermission) =>
    isOrganiser || session.volunteerPermissions.includes(perm);

  const { data: recentTx } = await admin
    .from("score_transactions")
    .select(
      "id, category, points, performance_tier, awarded_at, participants(full_name, current_passport)"
    )
    .eq("awarded_by", session.userId)
    .order("awarded_at", { ascending: false })
    .limit(8);

  const recentCount = recentTx?.length ?? 0;
  const recentPoints = (recentTx ?? []).reduce(
    (sum, tx) => sum + tx.points,
    0
  );

  const actions = [
    can("registration") && {
      href: "/volunteer/registration",
      label: "Registration & Passports",
      description: "Assign and replace physical passports",
      icon: <UserPlus className="h-4 w-4" />,
      tone: "violet" as const,
    },
    can("workshop") && {
      href: "/volunteer/attendance",
      label: "Workshop Attendance",
      description: "Verify workshop check-ins",
      icon: <BookCheck className="h-4 w-4" />,
      tone: "magenta" as const,
    },
    can("stall") && {
      href: "/volunteer/carnival",
      label: "Carnival Scoring",
      description: "Record stall tier results",
      icon: <Award className="h-4 w-4" />,
      tone: "sunset" as const,
    },
    can("stall") && {
      href: "/volunteer/stall-management",
      label: "Stall Live Status",
      description: "Open, in session, or closed",
      icon: <Radio className="h-4 w-4" />,
      tone: "holo" as const,
    },
    can("corporate") && {
      href: "/volunteer/company-operations",
      label: "Corporate Simulation",
      description: "Teams, executives, side quests",
      icon: <Building2 className="h-4 w-4" />,
      tone: "royal" as const,
    },
    can("activity") && {
      href: "/volunteer/activity-scoring",
      label: "Activity Scoring",
      description: "Talent show, campfire, treasure hunt",
      icon: <Sparkles className="h-4 w-4" />,
      tone: "magenta" as const,
    },
    {
      href: "/volunteer/scan",
      label: "Quick Passport Verify",
      description: "Look up any passport instantly",
      icon: <QrCode className="h-4 w-4" />,
      tone: "violet" as const,
    },
  ].filter(Boolean) as {
    href: string;
    label: string;
    description: string;
    icon: React.ReactNode;
    tone: "violet" | "magenta" | "sunset" | "holo" | "royal";
  }[];

  return (
    <div className="space-y-5">
      <section className="glass-card corner-bracket reveal relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(178,136,237,0.18),transparent_65%)] blur-2xl"
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <ul className="portal-meta">
              <li className="portal-date">
                {isOrganiser ? "Full organiser access" : "Volunteer access"}
              </li>
              <li>
                {session.volunteerPermissions.length}{" "}
                {session.volunteerPermissions.length === 1
                  ? "permission"
                  : "permissions"}
              </li>
            </ul>
            <div>
              <h1 className="font-editorial text-2xl font-bold tracking-[-0.03em] text-[#16141f] sm:text-[1.85rem]">
                Volunteer <em className="font-semibold text-[#492074]">Desk</em>
              </h1>
              <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#5a566b]">
                Signed in as {session.fullName}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/volunteer/scan">
                <Button size="sm">
                  <QrCode className="h-3.5 w-3.5" />
                  Scan a passport
                </Button>
              </Link>
              <Link href="/volunteer/liveboard">
                <Button size="sm" variant="outline">
                  Liveboard
                </Button>
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ChromeOrb size={60} className="sm:hidden" />
            <ChromeOrb size={86} className="hidden sm:block" />
          </div>
        </div>
      </section>

      <InstrumentPanel className="reveal [--reveal-delay:60ms]">
        <StatCell
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="violet"
          label="Permissions"
          value={session.volunteerPermissions.length}
          sub={isOrganiser ? "Full organiser access" : "Assigned stations"}
        />
        <StatCell
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="magenta"
          label="Recent submissions"
          value={recentCount}
          sub="Last 8 recorded"
        />
        <StatCell
          icon={<Trophy className="h-4 w-4" />}
          tone="sunset"
          label="Points awarded"
          value={recentPoints}
          sub="From your recent scans"
        />
        <StatCell
          icon={<QrCode className="h-4 w-4" />}
          tone="holo"
          label="Access"
          value={isOrganiser ? "Full" : "Station"}
          sub={isOrganiser ? "Organiser" : "Volunteer"}
        />
      </InstrumentPanel>

      <div className="grid gap-3 sm:grid-cols-2">
        {actions.map((action, index) => (
          <Link
            key={action.href}
            href={action.href}
            className="reveal group glass-card lift corner-bracket flex items-center gap-3 rounded-2xl p-4"
            style={
              {
                "--reveal-delay": `${60 + index * 40}ms`,
              } as React.CSSProperties
            }
          >
            <IconTile tone={action.tone} size="lg">
              {action.icon}
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[13.5px] font-semibold text-slate-900">
                {action.label}
              </p>
              <p className="text-[11.5px] leading-snug text-slate-500">
                {action.description}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-600" />
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="reveal [--reveal-delay:200ms]">
          <CardHeader>
            <CardTitle>Access</CardTitle>
            <CardDescription>
              Your station access. Organisers can update it.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {session.role === "organiser" ? (
              <Badge variant="default">Full organiser access</Badge>
            ) : session.volunteerPermissions.length > 0 ? (
              session.volunteerPermissions.map((perm) => (
                <Badge key={perm} variant="success">
                  {perm}
                </Badge>
              ))
            ) : (
              <Badge variant="warning">
                No station permissions assigned yet
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card className="reveal [--reveal-delay:240ms]">
          <CardHeader>
            <CardTitle>Recent scans</CardTitle>
            <CardDescription>Your latest scans.</CardDescription>
          </CardHeader>
          <CardContent>
            {!recentTx || recentTx.length === 0 ? (
              <p className="py-2 text-[13px] text-slate-500">
                No scans yet.
              </p>
            ) : (
              <div className="divide-y divide-violet-900/5">
                {recentTx.map((tx) => {
                  const p = tx.participants as unknown as {
                    full_name: string;
                    current_passport: string | null;
                  } | null;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {p?.full_name || "Participant"}{" "}
                          <span className="font-mono text-[11px] text-slate-500">
                            {p?.current_passport}
                          </span>
                        </p>
                        <p className="text-[11px] capitalize text-slate-500">
                          {tx.category}
                          {tx.performance_tier
                            ? ` · ${tx.performance_tier}`
                            : ""}
                        </p>
                      </div>
                      <Badge variant="success">+{tx.points} pts</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
