"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Download,
  Lock,
  RefreshCw,
  Trophy,
  Unlock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface IndRow {
  rank: number;
  prize_order: number;
  is_tied: boolean;
  participant_id: string;
  full_name: string;
  registration_id: string;
  current_passport: string | null;
  company_name: string | null;
  department_name: string | null;
  total_points: number;
  first_place_count: number;
  corporate_points: number;
  distinct_activities: number;
  activities_count: number;
}

interface CompRow {
  rank: number;
  is_tied: boolean;
  company_id: string;
  company_name: string;
  is_public_stage: boolean;
  base_score: number;
  side_quest_bonus: number;
  penalty_points: number;
  final_score: number;
  avg_integrated: number;
  avg_departmental: number;
  submitted_evaluations: number;
  is_finalised: boolean;
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null)[][]
) {
  const escape = (v: string | number | null) =>
    `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function MasterLiveboard({ isOrganiser }: { isOrganiser: boolean }) {
  const supabase = createClient();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"individual" | "company">("individual");
  const [category, setCategory] = useState("all");
  const [tieWinnerId, setTieWinnerId] = useState("");
  const [tieReason, setTieReason] = useState("");

  const { data: indRows = [], refetch: refetchInd } = useQuery<IndRow[]>({
    queryKey: ["master-ind-leaderboard", category],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "get_master_individual_leaderboard",
        { p_category: category }
      );
      if (error) throw new Error(error.message);
      return (data as IndRow[]) || [];
    },
    refetchInterval: 20_000,
  });

  const { data: compRows = [], refetch: refetchComp } = useQuery<CompRow[]>({
    queryKey: ["master-comp-leaderboard"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "get_master_company_leaderboard"
      );
      if (error) throw new Error(error.message);
      return (data as CompRow[]) || [];
    },
    refetchInterval: 20_000,
  });

  const isFinalised = compRows.some((c) => c.is_finalised);

  const top3Ties = indRows.filter((r) => r.rank <= 3 && r.is_tied);
  const firstPlaceCompanies = compRows.filter((c) => c.rank === 1 && c.is_tied);

  async function toggleFinalise() {
    await supabase.rpc("finalise_company_results", {
      p_finalise: !isFinalised,
    });
    queryClient.invalidateQueries({ queryKey: ["master-comp-leaderboard"] });
  }

  async function handleResolveCompanyTie() {
    if (!tieWinnerId || !tieReason.trim()) return;
    await supabase.rpc("resolve_company_tie", {
      p_winner_company_id: tieWinnerId,
      p_reason: tieReason.trim(),
    });
    setTieReason("");
    setTieWinnerId("");
    queryClient.invalidateQueries({ queryKey: ["master-comp-leaderboard"] });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
            <Trophy className="h-5 w-5" />
            <span>Restricted Master Liveboard</span>
          </h1>
          <p className="text-sm text-slate-500">
            Standard competition ranking (1, 2, 2, 4) with deterministic tie-break ordering for exports.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={tab === "individual" ? "default" : "outline"}
            onClick={() => setTab("individual")}
          >
            Individual ({indRows.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "company" ? "default" : "outline"}
            onClick={() => setTab("company")}
          >
            Companies ({compRows.length})
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              refetchInd();
              refetchComp();
            }}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {tab === "individual" ? (
        <div className="space-y-4">
          {top3Ties.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Top-3 Tie Detected ({top3Ties.length} participants)
                </p>
                <p className="text-xs text-amber-800">
                  Ordered by tie-break chain: 1st-place finishes &rarr; Corporate points &rarr; Distinct activities &rarr; Earliest timestamp.
                </p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle>Individual Leaderboard</CardTitle>
              <div className="flex flex-wrap gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium"
                >
                  <option value="all">All Categories</option>
                  <option value="workshop">Workshops</option>
                  <option value="carnival">AI Career Carnival</option>
                  <option value="side_quest">Side Quests</option>
                  <option value="departmental">Departmental Tasks</option>
                  <option value="talent_show">Talent Show</option>
                  <option value="campfire">Campfire</option>
                  <option value="treasure_hunt">AI Treasure Hunt</option>
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadCsv(
                      `overtime26-individual-${category}.csv`,
                      [
                        "Display Rank",
                        "Prize Order",
                        "Tied",
                        "Name",
                        "Reg ID",
                        "Passport",
                        "Company",
                        "Department",
                        "1st Places",
                        "Corp Pts",
                        "Distinct Activities",
                        "Total Points",
                      ],
                      indRows.map((r) => [
                        r.rank,
                        r.prize_order,
                        r.is_tied ? "Yes" : "No",
                        r.full_name,
                        r.registration_id,
                        r.current_passport,
                        r.company_name,
                        r.department_name,
                        r.first_place_count,
                        r.corporate_points,
                        r.distinct_activities,
                        r.total_points,
                      ])
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Participant</th>
                    <th className="py-2 pr-3">Passport</th>
                    <th className="py-2 pr-3">Company / Dept</th>
                    <th className="py-2 pr-3 text-right">1sts</th>
                    <th className="py-2 pr-3 text-right">Activities</th>
                    <th className="py-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {indRows.map((r) => (
                    <tr key={r.participant_id}>
                      <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                        #{r.rank}
                        {r.is_tied && (
                          <Badge variant="warning" className="ml-1.5">
                            Tied
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-slate-900">
                          {r.full_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.registration_id}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-xs">
                        {r.current_passport || "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {r.company_name || "—"}
                        {r.department_name ? ` · ${r.department_name}` : ""}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-xs">
                        {r.first_place_count}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-xs">
                        {r.distinct_activities}
                      </td>
                      <td className="py-2.5 text-right font-semibold">
                        {r.total_points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          {firstPlaceCompanies.length > 1 && !isFinalised && (
            <Card className="border-amber-300 bg-amber-50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-amber-900">
                  <AlertTriangle className="h-4 w-4" />
                  <span>
                    1st-Place Tie Detected ({firstPlaceCompanies.length}{" "}
                    companies at {firstPlaceCompanies[0].final_score} pts)
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-amber-900">
                  1st-place ties require an explicit organiser/judge deciding call recorded in the audit log.
                </p>
                {isOrganiser && (
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={tieWinnerId}
                      onChange={(e) => setTieWinnerId(e.target.value)}
                      className="h-9 rounded-lg border border-amber-300 bg-white px-3 text-xs"
                    >
                      <option value="">Select 1st-place winner...</option>
                      {firstPlaceCompanies.map((c) => (
                        <option key={c.company_id} value={c.company_id}>
                          {c.company_name}
                        </option>
                      ))}
                    </select>
                    <Input
                      className="flex-1 min-w-[200px] bg-white h-9"
                      placeholder="Deciding reason (audited)..."
                      value={tieReason}
                      onChange={(e) => setTieReason(e.target.value)}
                    />
                    <Button
                      size="sm"
                      onClick={handleResolveCompanyTie}
                      disabled={!tieWinnerId || !tieReason.trim()}
                    >
                      Record Decision &amp; Finalise
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle>Corporate Simulation Leaderboard</CardTitle>
                <Badge variant={isFinalised ? "success" : "warning"}>
                  {isFinalised ? "Finalised" : "Live Draft"}
                </Badge>
              </div>
              <div className="flex gap-2">
                {isOrganiser && (
                  <Button size="sm" variant="outline" onClick={toggleFinalise}>
                    {isFinalised ? (
                      <>
                        <Unlock className="h-3.5 w-3.5" />
                        <span>Reopen Results</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Finalise Results</span>
                      </>
                    )}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadCsv(
                      "overtime26-companies.csv",
                      [
                        "Rank",
                        "Tied",
                        "Company",
                        "Base Score (/90)",
                        "Side Quest Bonus (/10)",
                        "Penalties",
                        "Final Score (/100)",
                        "Integrated Avg",
                        "Dept Avg",
                        "Judges Submitted",
                      ],
                      compRows.map((c) => [
                        c.rank,
                        c.is_tied ? "Yes" : "No",
                        c.company_name,
                        c.base_score,
                        c.side_quest_bonus,
                        c.penalty_points,
                        c.final_score,
                        c.avg_integrated,
                        c.avg_departmental,
                        c.submitted_evaluations,
                      ])
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3 text-right">Base (/90)</th>
                    <th className="py-2 pr-3 text-right">Side Quest (/10)</th>
                    <th className="py-2 pr-3 text-right">Penalty</th>
                    <th className="py-2 pr-3 text-right">Final (/100)</th>
                    <th className="py-2 text-right">Evals</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {compRows.map((c) => (
                    <tr key={c.company_id}>
                      <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                        #{c.rank}
                        {c.is_tied && !isFinalised && (
                          <Badge variant="warning" className="ml-1.5">
                            Tied
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        {c.company_name}
                        {c.is_public_stage && (
                          <Badge variant="warning" className="ml-2">
                            Public Stage
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right">{c.base_score}</td>
                      <td className="py-2.5 pr-3 text-right">
                        +{c.side_quest_bonus}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-red-600">
                        -{c.penalty_points}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold">
                        {Number(c.final_score).toFixed(2)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-slate-500">
                        {c.submitted_evaluations}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
