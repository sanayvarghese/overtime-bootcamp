"use client";

import { useEffect, useState } from "react";
import { Shuffle, Timer, Unlock } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface JudgeRow {
  id: string;
  full_name: string;
  email: string;
}

interface CompanyRow {
  id: string;
  name: string;
}

interface AssignmentRow {
  id: string;
  judge_id: string;
  company_id: string;
  is_public_stage: boolean;
}

interface EvalRow {
  id: string;
  status: string;
  weighted_base_score: number;
  companies: { name: string } | null;
  judges: { full_name: string } | null;
}

interface PresRow {
  company_id: string;
  is_public_stage: boolean;
  duration_seconds: number | null;
  overrun_seconds: number | null;
  penalty_points: number;
}

export default function AdminJudgesPage() {
  const supabase = createClient();
  const [judges, setJudges] = useState<JudgeRow[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [evals, setEvals] = useState<EvalRow[]>([]);
  const [presentations, setPresentations] = useState<PresRow[]>([]);
  const [selectedJudge, setSelectedJudge] = useState("");
  const [selectedCompany, setSelectedCompany] = useState("");
  const [penalties, setPenalties] = useState<
    Record<string, { duration: string; overrun: string; penalty: string }>
  >({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [jRes, cRes, aRes, eRes, pRes] = await Promise.all([
      supabase.from("judges").select("id, full_name, email").eq("is_active", true),
      supabase.from("companies").select("id, name").order("code"),
      supabase.from("judge_assignments").select("*"),
      supabase
        .from("company_evaluations")
        .select(
          "id, status, weighted_base_score, companies(name), judges(full_name)"
        )
        .order("updated_at", { ascending: false }),
      supabase.from("presentations").select("*"),
    ]);

    const jList = (jRes.data as JudgeRow[]) || [];
    const cList = (cRes.data as CompanyRow[]) || [];
    const pList = (pRes.data as PresRow[]) || [];

    setJudges(jList);
    setCompanies(cList);
    setAssignments((aRes.data as AssignmentRow[]) || []);
    setEvals((eRes.data as unknown as EvalRow[]) || []);
    setPresentations(pList);

    if (!selectedJudge && jList.length > 0) setSelectedJudge(jList[0].id);
    if (!selectedCompany && cList.length > 0) setSelectedCompany(cList[0].id);

    const penMap: Record<
      string,
      { duration: string; overrun: string; penalty: string }
    > = {};
    for (const c of cList) {
      const pr = pList.find((x) => x.company_id === c.id);
      penMap[c.id] = {
        duration: String(pr?.duration_seconds ?? 600),
        overrun: String(pr?.overrun_seconds ?? 0),
        penalty: String(pr?.penalty_points ?? 0),
      };
    }
    setPenalties(penMap);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function assignJudge() {
    if (!selectedJudge || !selectedCompany) return;
    setError(null);
    const { error: err } = await supabase.from("judge_assignments").upsert(
      { judge_id: selectedJudge, company_id: selectedCompany },
      { onConflict: "judge_id,company_id" }
    );
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Assigned company to judge.");
    load();
  }

  async function removeAssignment(id: string) {
    await supabase.from("judge_assignments").delete().eq("id", id);
    load();
  }

  async function drawPublicStage() {
    setError(null);
    const { data, error: err } = await supabase.rpc(
      "draw_public_stage_company"
    );
    if (err) {
      setError(err.message);
      return;
    }
    setNotice(`Public Stage Company Selected: ${data.company_name}`);
    load();
  }

  async function savePenalty(companyId: string) {
    const p = penalties[companyId];
    if (!p) return;
    setError(null);
    const { error: err } = await supabase.rpc("record_presentation_penalty", {
      p_company_id: companyId,
      p_duration_seconds: Number(p.duration) || 0,
      p_overrun_seconds: Number(p.overrun) || 0,
      p_penalty_points: Number(p.penalty) || 0,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Saved presentation timing & penalty.");
    load();
  }

  async function reopenEval(evalId: string) {
    await supabase.rpc("reopen_evaluation", {
      p_evaluation_id: evalId,
      p_reason: "Reopened by organiser",
    });
    setNotice("Evaluation reopened for editing.");
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Judging &amp; Presentation Management
          </h1>
          <p className="text-sm text-slate-500">
            Assign judges, draw the public-stage company, manage presentation penalties, and reopen evaluations.
          </p>
        </div>
        <Button onClick={drawPublicStage} variant="outline" size="sm">
          <Shuffle className="h-4 w-4" />
          <span>Draw Public Stage Company</span>
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      {/* Judge Assignments */}
      <Card>
        <CardHeader>
          <CardTitle>Assign Companies to Judges</CardTitle>
          <CardDescription>
            Standard setup: 2 companies per judge, plus 1 random company for public stage.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedJudge}
              onChange={(e) => setSelectedJudge(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {judges.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.full_name}
                </option>
              ))}
            </select>
            <select
              value={selectedCompany}
              onChange={(e) => setSelectedCompany(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button onClick={assignJudge}>Assign</Button>
          </div>

          <div className="divide-y divide-slate-100">
            {assignments.map((a) => {
              const j = judges.find((x) => x.id === a.judge_id);
              const c = companies.find((x) => x.id === a.company_id);
              return (
                <div
                  key={a.id}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <span>
                    <strong>{j?.full_name}</strong> &rarr; {c?.name}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeAssignment(a.id)}
                  >
                    Remove
                  </Button>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Presentation Timing & Penalties */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-4 w-4" />
            <span>Presentation Timings &amp; Penalties</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {companies.map((c) => {
            const pr = presentations.find((x) => x.company_id === c.id);
            const pState = penalties[c.id] || {
              duration: "600",
              overrun: "0",
              penalty: "0",
            };
            return (
              <div
                key={c.id}
                className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 p-3"
              >
                <div className="min-w-[180px] flex-1">
                  <p className="font-medium text-sm text-slate-900">{c.name}</p>
                  {pr?.is_public_stage && (
                    <Badge variant="warning">Public Stage</Badge>
                  )}
                </div>
                <div className="w-28 space-y-1">
                  <Label className="text-xs">Duration (sec)</Label>
                  <Input
                    type="number"
                    value={pState.duration}
                    onChange={(e) =>
                      setPenalties((prev) => ({
                        ...prev,
                        [c.id]: { ...pState, duration: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="w-28 space-y-1">
                  <Label className="text-xs">Overrun (sec)</Label>
                  <Input
                    type="number"
                    value={pState.overrun}
                    onChange={(e) =>
                      setPenalties((prev) => ({
                        ...prev,
                        [c.id]: { ...pState, overrun: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="w-28 space-y-1">
                  <Label className="text-xs">Penalty (pts)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    value={pState.penalty}
                    onChange={(e) =>
                      setPenalties((prev) => ({
                        ...prev,
                        [c.id]: { ...pState, penalty: e.target.value },
                      }))
                    }
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => savePenalty(c.id)}
                >
                  Save
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Judge Evaluations & Reopen */}
      <Card>
        <CardHeader>
          <CardTitle>Submitted Judge Evaluations</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {evals.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <div>
                <p className="font-medium text-slate-900">
                  {ev.companies?.name} — {ev.judges?.full_name}
                </p>
                <p className="text-xs text-slate-500">
                  Base: {ev.weighted_base_score} / 90
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge
                  variant={ev.status === "submitted" ? "success" : "warning"}
                >
                  {ev.status}
                </Badge>
                {ev.status === "submitted" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => reopenEval(ev.id)}
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Reopen</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
