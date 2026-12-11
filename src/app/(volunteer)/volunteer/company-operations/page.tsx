"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles } from "lucide-react";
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

const EXEC_ROLES = ["CEO", "CTO", "COO", "CPO", "CFO"] as const;

interface CompanyRow {
  id: string;
  code: string;
  name: string;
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
  full_name: string;
  registration_id: string;
}

interface ExecRow {
  company_id: string;
  participant_id: string;
  role: (typeof EXEC_ROLES)[number];
}

export default function VolunteerCompanyOperationsPage() {
  const supabase = createClient();
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [departments, setDepartments] = useState<DeptRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [execs, setExecs] = useState<ExecRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setError(null);
    const { data, error: rpcErr } = await supabase.rpc("get_corporate_rosters");
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    setCompanies((data?.companies as CompanyRow[]) || []);
    setDepartments((data?.departments as DeptRow[]) || []);
    setMembers((data?.members as MemberRow[]) || []);
    setExecs((data?.executives as ExecRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function assignExec(
    companyId: string,
    role: (typeof EXEC_ROLES)[number],
    participantId: string
  ) {
    setError(null);
    setNotice(null);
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
    load();
  }

  async function moveDept(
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
    load();
  }

  async function swapMembers(participantA: string, participantB: string) {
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
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Corporate Simulation Operations
          </h1>
          <p className="text-sm text-slate-500">
            Assign Chief roles (1 per member), adjust departments, and monitor CEO completion.
          </p>
        </div>
        <Link href="/volunteer/side-quests">
          <Button size="sm">
            <Sparkles className="h-4 w-4" />
            <span>Score Side Quests</span>
          </Button>
        </Link>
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

      <div className="space-y-4">
        {companies.map((c) => {
          const cMembers = members.filter((m) => m.company_id === c.id);
          const cExecs = execs.filter((e) => e.company_id === c.id);
          return (
            <Card key={c.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{c.name}</CardTitle>
                  <div className="flex gap-2">
                    <Badge variant="secondary">{cMembers.length} members</Badge>
                    {c.is_completed && (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        CEO Marked Complete
                      </Badge>
                    )}
                  </div>
                </div>
                <CardDescription>
                  Each member can hold at most one Chief role while remaining in their department.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-5">
                  {EXEC_ROLES.map((role) => {
                    const curr = cExecs.find((e) => e.role === role);
                    return (
                      <div key={role} className="space-y-1">
                        <span className="text-xs font-medium text-slate-600">
                          {role}
                        </span>
                        <select
                          value={curr?.participant_id || ""}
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
                                {m.full_name}
                                {otherExec ? ` (${otherExec.role})` : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <CompanyDepartmentBoard
                    companyId={c.id}
                    departments={departments}
                    members={cMembers}
                    executives={cExecs}
                    onMoveMember={moveDept}
                    onSwapMembers={swapMembers}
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
