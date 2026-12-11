"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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
  EmptyState,
  IconTile,
  InstrumentPanel,
  ProgressBar,
  StatCell,
} from "@/components/ui/iridescent";

interface AssignedCompany {
  company_id: string;
  is_public_stage: boolean;
  companies: { id: string; name: string; code: string } | null;
}

interface EvalRow {
  company_id: string;
  status: string;
  weighted_base_score: number;
}

export default function JudgeDashboardPage() {
  const supabase = createClient();
  const [assigned, setAssigned] = useState<AssignedCompany[]>([]);
  const [evals, setEvals] = useState<EvalRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase
        .from("judge_assignments")
        .select("company_id, is_public_stage, companies(id, name, code)"),
      supabase
        .from("company_evaluations")
        .select("company_id, status, weighted_base_score"),
    ])
      .then(([aRes, eRes]) => {
        setAssigned((aRes.data as unknown as AssignedCompany[]) || []);
        setEvals((eRes.data as EvalRow[]) || []);
      })
      .finally(() => setLoaded(true));
  }, [supabase]);

  const evalMap = new Map(evals.map((e) => [e.company_id, e]));
  const submitted = assigned.filter(
    (a) => evalMap.get(a.company_id)?.status === "submitted"
  ).length;
  const drafts = assigned.filter(
    (a) => evalMap.get(a.company_id)?.status === "draft"
  ).length;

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
              <Badge variant="default">
                <Star className="h-3 w-3" />
                Evaluation panel
              </Badge>
              <Badge variant="secondary">
                {assigned.length} assigned
              </Badge>
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Evaluation Panel
              </h1>
              <p className="mt-0.5 text-[13px] text-slate-500">
                Score your assigned companies.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/judge/evaluation">
                <Button size="sm">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Open evaluation form
                </Button>
              </Link>
              <Link href="/judge/submissions">
                <Button size="sm" variant="outline">
                  My submissions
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

      {loaded && assigned.length > 0 && (
        <InstrumentPanel className="reveal [--reveal-delay:60ms]">
          <StatCell
            icon={<Building2 className="h-4 w-4" />}
            tone="violet"
            label="Assigned"
            value={assigned.length}
            sub="Assigned"
          />
          <StatCell
            icon={<ClipboardCheck className="h-4 w-4" />}
            tone="magenta"
            label="Submitted"
            value={submitted}
            sub="Locked"
            progress={submitted}
            progressMax={assigned.length}
          />
          <StatCell
            icon={<Star className="h-4 w-4" />}
            tone="sunset"
            label="Drafts"
            value={drafts}
            sub="Saved"
          />
          <StatCell
            icon={<ClipboardCheck className="h-4 w-4" />}
            tone="holo"
            label="Remaining"
            value={Math.max(0, assigned.length - submitted)}
            sub="To score"
          />
        </InstrumentPanel>
      )}

      {!loaded ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl bg-white/60"
            />
          ))}
        </div>
      ) : assigned.length === 0 ? (
        <Card className="reveal [--reveal-delay:100ms]">
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="No companies assigned yet"
            description="Organisers will assign your companies before presentations begin."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {assigned.map((a, index) => {
            const ev = evalMap.get(a.company_id);
            const score = ev?.weighted_base_score ?? 0;
            return (
              <Card
                key={a.company_id}
                className="reveal lift"
                style={
                  {
                    "--reveal-delay": `${100 + index * 50}ms`,
                  } as React.CSSProperties
                }
              >
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <IconTile tone="violet" size="md">
                      <Building2 className="h-4 w-4" />
                    </IconTile>
                    <div className="min-w-0">
                      <p className="truncate font-display text-[15px] font-semibold text-slate-900">
                        {a.companies?.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {a.is_public_stage
                          ? "Public stage presentation"
                          : a.companies?.code}
                      </p>
                    </div>
                    <Badge
                      variant={
                        ev?.status === "submitted"
                          ? "success"
                          : ev?.status === "draft"
                            ? "warning"
                            : "secondary"
                      }
                      className="ml-1 shrink-0"
                    >
                      {ev?.status || "not started"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 sm:w-[22rem]">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-end justify-between">
                        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
                          Weighted base
                        </span>
                        <span className="font-display text-lg font-semibold text-slate-900">
                          {score}
                          <span className="text-[11px] font-medium text-slate-500">
                            {" "}
                            / 90
                          </span>
                        </span>
                      </div>
                      <ProgressBar value={score} max={90} className="mt-1.5" />
                    </div>
                    <Link
                      href={`/judge/evaluation?companyId=${a.company_id}`}
                      className="shrink-0"
                    >
                      <Button
                        size="sm"
                        variant={
                          ev?.status === "submitted" ? "outline" : "default"
                        }
                      >
                        {ev?.status === "submitted" ? "View" : "Evaluate"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
