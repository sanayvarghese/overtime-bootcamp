"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, RefreshCw, Shuffle } from "lucide-react";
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

interface ProposalAssignment {
  participant_id: string;
  full_name: string;
  college: string | null;
  registration_id: string;
  company_id: string;
  department_id: string;
}

interface ProposalResponse {
  proposal_id: string;
  seed: string;
  total_participants: number;
  assignments: ProposalAssignment[];
}

export default function AdminTeamRandomizerPage() {
  const supabase = createClient();
  const [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>(
    []
  );
  const [proposal, setProposal] = useState<ProposalResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase.from("companies").select("id, name").order("code"),
      supabase.from("departments").select("id, name").order("sort_order"),
    ]).then(([cRes, dRes]) => {
      setCompanies(cRes.data || []);
      setDepartments(dRes.data || []);
    });
  }, [supabase]);

  async function handleGenerate() {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "generate_team_proposal"
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setProposal(data as ProposalResponse);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm() {
    if (!proposal) return;
    setError(null);
    setConfirming(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "confirm_team_proposal",
        { p_proposal_id: proposal.proposal_id }
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setSuccessMsg(
        `Confirmed! Assigned ${data.members_assigned} participants across 5 companies and 6 departments.`
      );
      setProposal(null);
    } finally {
      setConfirming(false);
    }
  }

  const deptNameMap = new Map(departments.map((d) => [d.id, d.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Corporate Simulation Team Randomizer
          </h1>
          <p className="text-sm text-slate-500">
            Randomly balance eligible participants across 5 companies and 6 departments.
          </p>
        </div>
        <Link href="/admin/companies">
          <Button variant="outline" size="sm">
            Manage Companies &amp; Executives
          </Button>
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Generate Balanced Draft</CardTitle>
          <CardDescription>
            Preview and regenerate drafts before confirming live memberships.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={handleGenerate} disabled={loading}>
            {proposal ? (
              <RefreshCw className="h-4 w-4" />
            ) : (
              <Shuffle className="h-4 w-4" />
            )}
            <span>
              {loading
                ? "Generating..."
                : proposal
                  ? "Regenerate Draft"
                  : "Generate Team Proposal"}
            </span>
          </Button>

          {proposal && (
            <Button
              variant="default"
              onClick={handleConfirm}
              disabled={confirming}
              className="bg-emerald-700 hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {confirming
                  ? "Confirming..."
                  : `Confirm & Save (${proposal.total_participants} participants)`}
              </span>
            </Button>
          )}
        </CardContent>
      </Card>

      {proposal && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {companies.map((c) => {
            const members = proposal.assignments.filter(
              (a) => a.company_id === c.id
            );
            return (
              <Card key={c.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{c.name}</CardTitle>
                    <Badge variant="secondary">{members.length} members</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs">
                  {members.map((m) => (
                    <div
                      key={m.participant_id}
                      className="flex items-center justify-between border-b border-slate-100 py-1 last:border-0"
                    >
                      <span className="font-medium text-slate-900">
                        {m.full_name}
                      </span>
                      <span className="text-slate-500 truncate max-w-[140px]">
                        {deptNameMap.get(m.department_id)}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
