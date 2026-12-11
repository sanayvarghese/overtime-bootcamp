"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Save, Shuffle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CompanyDepartmentBoard } from "@/components/corporate/company-department-board";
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

const SIM_PHASES = [
  "Company Formation & Executive Selection",
  "Problem Statement Briefing",
  "Company Preparation & Planning",
  "Departmental Challenges & Side Quests",
  "Interdepartmental Collaboration",
  "Surprise Client Update",
  "Final Company Integration",
  "Company Presentations",
  "Judging & Preliminary Results",
];

const EXEC_ROLES = ["CEO", "CTO", "COO", "CPO", "CFO"] as const;

interface CompanyRow {
  id: string;
  code: string;
  name: string;
  workspace_url: string | null;
  is_completed: boolean;
}

interface DeptRow {
  id: string;
  name: string;
}

interface MemberRow {
  participant_id: string;
  company_id: string;
  department_id: string;
  participants: { full_name: string; registration_id: string } | null;
}

interface ExecRow {
  company_id: string;
  participant_id: string;
  role: (typeof EXEC_ROLES)[number];
}

export default function AdminCompaniesPage() {
  const supabase = createClient();
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [departments, setDepartments] = useState<DeptRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [execs, setExecs] = useState<ExecRow[]>([]);
  const [driveInputs, setDriveInputs] = useState<Record<string, string>>({});
  const [problemUrl, setProblemUrl] = useState("");
  const [phase, setPhase] = useState(SIM_PHASES[0]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    const [cRes, dRes, mRes, eRes, sRes] = await Promise.all([
      supabase
        .from("companies")
        .select("id, code, name, workspace_url, is_completed")
        .order("code"),
      supabase.from("departments").select("id, name").order("sort_order"),
      supabase
        .from("company_memberships")
        .select(
          "participant_id, company_id, department_id, participants(full_name, registration_id)"
        )
        .eq("is_active", true),
      supabase
        .from("executive_assignments")
        .select("company_id, participant_id, role")
        .eq("is_active", true),
      supabase
        .from("event_settings")
        .select("key, value")
        .in("key", ["problem_statement_url", "sim_current_phase"]),
    ]);

    const firstErr = cRes.error || dRes.error || mRes.error || eRes.error || sRes.error;
    if (firstErr) {
      setError(firstErr.message);
    }

    const cList = (cRes.data as CompanyRow[]) || [];
    setCompanies(cList);
    const urls: Record<string, string> = {};
    cList.forEach((c) => {
      urls[c.id] = c.workspace_url || "";
    });
    setDriveInputs(urls);
    setDepartments((dRes.data as DeptRow[]) || []);
    setMembers((mRes.data as unknown as MemberRow[]) || []);
    setExecs((eRes.data as ExecRow[]) || []);

    for (const s of sRes.data || []) {
      if (s.key === "problem_statement_url") {
        setProblemUrl(typeof s.value === "string" ? s.value : "");
      }
      if (s.key === "sim_current_phase" && typeof s.value === "string") {
        setPhase(s.value);
      }
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveGlobalSettings() {
    setError(null);
    setNotice(null);
    const { error: e1 } = await supabase
      .from("event_settings")
      .upsert([
        { key: "problem_statement_url", value: problemUrl.trim() },
        { key: "sim_current_phase", value: phase },
      ]);
    if (e1) {
      setError(e1.message);
      return;
    }
    setNotice("Updated problem statement link and simulation phase.");
  }

  async function saveDriveUrl(companyId: string) {
    setError(null);
    setNotice(null);
    const { error: err } = await supabase
      .from("companies")
      .update({ workspace_url: driveInputs[companyId]?.trim() || null })
      .eq("id", companyId);
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Saved Shared Google Drive link.");
    loadAll();
  }

  async function assignExec(
    companyId: string,
    role: (typeof EXEC_ROLES)[number],
    participantId: string
  ) {
    setError(null);
    const { error: err } = await supabase.rpc("set_executive", {
      p_company_id: companyId,
      p_role: role,
      p_participant_id: participantId || null,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setNotice(participantId ? `Assigned ${role}.` : `Cleared ${role}.`);
    loadAll();
  }

  async function handleMoveMember(
    participantId: string,
    companyId: string,
    departmentId: string
  ) {
    setError(null);
    const { error: err } = await supabase.rpc("move_member", {
      p_participant_id: participantId,
      p_company_id: companyId,
      p_department_id: departmentId,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Moved participant.");
    loadAll();
  }

  async function handleSwapMembers(participantA: string, participantB: string) {
    setError(null);
    const { error: err } = await supabase.rpc("swap_members", {
      p_participant_a: participantA,
      p_participant_b: participantB,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setNotice("Swapped members across departments.");
    loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Corporate Simulation Management
          </h1>
          <p className="text-sm text-slate-500">
            Configure problem statement link, company Google Drive folders, phases, executives, and rosters.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/side-quests">
            <Button variant="outline" size="sm">
              Side Quests
            </Button>
          </Link>
          <Link href="/admin/team-randomizer">
            <Button size="sm">
              <Shuffle className="h-4 w-4" />
              <span>Team Randomizer</span>
            </Button>
          </Link>
        </div>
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

      {/* Global Problem Statement & Phase */}
      <Card>
        <CardHeader>
          <CardTitle>Problem Statement &amp; Simulation Phase</CardTitle>
          <CardDescription>
            Displayed to all 5 companies on their Corporate Simulation portal.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="problemUrl">Problem Statement File Link</Label>
            <Input
              id="problemUrl"
              placeholder="https://drive.google.com/file/d/..."
              value={problemUrl}
              onChange={(e) => setProblemUrl(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phase">Current Simulation Phase</Label>
            <select
              id="phase"
              value={phase}
              onChange={(e) => setPhase(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {SIM_PHASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button onClick={saveGlobalSettings}>
              <Save className="h-4 w-4" />
              <span>Save Simulation Settings</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Company Cards */}
      <div className="space-y-4">
        {companies.map((c) => {
          const cMembers = members.filter((m) => m.company_id === c.id);
          const cExecs = execs.filter((e) => e.company_id === c.id);

          return (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <span>{c.name}</span>
                      <Badge variant="secondary">
                        {cMembers.length} members
                      </Badge>
                      {c.is_completed && (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          CEO Marked Complete
                        </Badge>
                      )}
                    </CardTitle>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Shared Google Drive link */}
                <div className="flex flex-wrap gap-2 items-end">
                  <div className="flex-1 min-w-[240px] space-y-1">
                    <Label>Shared Google Drive Link</Label>
                    <Input
                      placeholder="https://drive.google.com/drive/folders/..."
                      value={driveInputs[c.id] || ""}
                      onChange={(e) =>
                        setDriveInputs((prev) => ({
                          ...prev,
                          [c.id]: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => saveDriveUrl(c.id)}
                  >
                    <Save className="h-4 w-4" />
                    <span>Save Drive Link</span>
                  </Button>
                </div>

                {/* Executive Assignments */}
                <div className="grid gap-2 sm:grid-cols-5">
                  {EXEC_ROLES.map((role) => {
                    const current = cExecs.find((e) => e.role === role);
                    return (
                      <div key={role} className="space-y-1">
                        <Label className="text-xs">{role}</Label>
                        <select
                          value={current?.participant_id || ""}
                          onChange={(e) =>
                            assignExec(c.id, role, e.target.value)
                          }
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {cMembers.map((m) => {
                            const otherExec = cExecs.find(
                              (e) =>
                                e.participant_id === m.participant_id &&
                                e.role !== role
                            );
                            return (
                              <option
                                key={m.participant_id}
                                value={m.participant_id}
                                disabled={!!otherExec}
                              >
                                {m.participants?.full_name}
                                {otherExec ? ` (${otherExec.role})` : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    );
                  })}
                </div>

                {/* Grouped, Color-Coded Department Board with Drag & Drop / Swap */}
                <div className="border-t border-slate-100 pt-3">
                  <CompanyDepartmentBoard
                    companyId={c.id}
                    departments={departments}
                    members={cMembers.map((m) => ({
                      participant_id: m.participant_id,
                      company_id: m.company_id,
                      department_id: m.department_id,
                      full_name: m.participants?.full_name || "Participant",
                      registration_id: m.participants?.registration_id,
                    }))}
                    executives={cExecs}
                    onMoveMember={handleMoveMember}
                    onSwapMembers={handleSwapMembers}
                  />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
