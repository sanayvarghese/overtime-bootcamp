"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  FolderOpen,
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

interface CompanyData {
  assigned: boolean;
  sim_current_phase: string;
  problem_statement_url: string;
  company?: {
    id: string;
    code: string;
    name: string;
    description: string | null;
    workspace_url: string | null;
    is_completed: boolean;
  };
  is_ceo?: boolean;
  departments?: {
    id: string;
    name: string;
    description: string | null;
    deliverables_summary: string | null;
    is_mine: boolean;
    members: { id: string; full_name: string; exec_role: string | null }[];
  }[];
  side_quests?: {
    id: string;
    title: string;
    description: string | null;
    difficulty: string;
    company_points: number;
    completed: boolean;
  }[];
  side_quest_bonus?: number;
  side_quest_cap?: number;
}

export default function ParticipantCompanyPage() {
  const supabase = createClient();
  const queryClient = useQueryClient();
  const [marking, setMarking] = useState(false);

  const { data, isLoading } = useQuery<CompanyData>({
    queryKey: ["participant-company"],
    queryFn: async () => {
      const { data: res, error } = await supabase.rpc("get_my_company");
      if (error) throw new Error(error.message);
      return res as CompanyData;
    },
    refetchInterval: 45_000,
  });

  async function handleMarkComplete() {
    if (!data?.company?.id) return;
    setMarking(true);
    try {
      await supabase.rpc("mark_company_complete", {
        p_company_id: data.company.id,
      });
      queryClient.invalidateQueries({ queryKey: ["participant-company"] });
    } finally {
      setMarking(false);
    }
  }

  if (isLoading || !data) {
    return <div className="h-40 rounded-xl bg-slate-200 animate-pulse" />;
  }

  if (!data.assigned || !data.company) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Corporate Simulation</CardTitle>
          <CardDescription>
            You have not been assigned to a simulated company yet.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {data.company.name}
            </h1>
            {data.company.is_completed && (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Work Marked Complete
              </Badge>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Current Phase: <strong>{data.sim_current_phase || "Pending"}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {data.problem_statement_url && (
            <a
              href={data.problem_statement_url}
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline" size="sm">
                <FileText className="h-4 w-4" />
                <span>Problem Statement</span>
                <ExternalLink className="h-3 w-3" />
              </Button>
            </a>
          )}
          {data.company.workspace_url && (
            <a
              href={data.company.workspace_url}
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="default" size="sm">
                <FolderOpen className="h-4 w-4" />
                <span>Shared Google Drive</span>
                <ExternalLink className="h-3 w-3" />
              </Button>
            </a>
          )}
          {data.is_ceo && !data.company.is_completed && (
            <Button
              size="sm"
              onClick={handleMarkComplete}
              disabled={marking}
              className="bg-emerald-700 hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {marking ? "Submitting..." : "CEO: Mark Work Complete"}
              </span>
            </Button>
          )}
        </div>
      </div>

      {/* Departments Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.departments?.map((dept) => (
          <Card
            key={dept.id}
            className={dept.is_mine ? "border-slate-900" : undefined}
          >
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>{dept.name}</span>
                </CardTitle>
                {dept.is_mine && <Badge variant="default">Your Dept</Badge>}
              </div>
              {dept.deliverables_summary && (
                <CardDescription className="text-xs">
                  {dept.deliverables_summary}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              {dept.members.length === 0 ? (
                <p className="text-slate-400">No members assigned</p>
              ) : (
                dept.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between py-0.5"
                  >
                    <span className="font-medium text-slate-900">
                      {m.full_name}
                    </span>
                    {m.exec_role && (
                      <Badge variant="warning">{m.exec_role}</Badge>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Side Quests Board */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Company Side Quests</CardTitle>
              <CardDescription>
                Each quest can be completed once per company. Bonus capped at{" "}
                {data.side_quest_cap} pts.
              </CardDescription>
            </div>
            <Badge variant="default">
              Bonus: {data.side_quest_bonus} / {data.side_quest_cap} pts
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {data.side_quests?.map((sq) => (
            <div
              key={sq.id}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <div className="flex items-center gap-2.5">
                {sq.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                )}
                <div>
                  <p className="font-medium text-slate-900">{sq.title}</p>
                  {sq.description && (
                    <p className="text-xs text-slate-500">{sq.description}</p>
                  )}
                </div>
              </div>
              <Badge variant={sq.completed ? "success" : "secondary"}>
                {sq.difficulty} · +{sq.company_points}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
