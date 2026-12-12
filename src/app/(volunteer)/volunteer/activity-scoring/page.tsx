"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { generateIdempotencyKey } from "@/lib/utils";
import {
  VolunteerScanFlow,
  type ResolvedParticipant,
} from "@/components/scan/volunteer-scan-flow";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ActivityRow {
  id: string;
  title: string;
  category: string;
  scope: string;
  default_points: number;
}

interface CompanyRow {
  id: string;
  name: string;
}

export default function VolunteerActivityScoringPage() {
  const supabase = createClient();
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [pointsOverride, setPointsOverride] = useState("");
  const [teamMsg, setTeamMsg] = useState<string | null>(null);
  const [submittingTeam, setSubmittingTeam] = useState(false);
  const submittingTeamRef = useRef(false);
  const teamKeyRef = useRef<string | null>(null);

  useEffect(() => {
    Promise.all([
      supabase
        .from("event_activities")
        .select("id, title, category, scope, default_points")
        .eq("is_active", true),
      supabase.from("companies").select("id, name").order("code"),
    ]).then(([aRes, cRes]) => {
      const aList = (aRes.data as ActivityRow[]) || [];
      const cList = (cRes.data as CompanyRow[]) || [];
      setActivities(aList);
      setCompanies(cList);
      if (aList.length > 0) {
        setSelectedId(aList[0].id);
        setPointsOverride(String(aList[0].default_points));
      }
      if (cList.length > 0) setSelectedCompanyId(cList[0].id);
    });
  }, [supabase]);

  const current = activities.find((a) => a.id === selectedId);

  async function handleConfirmIndividual(
    participant: ResolvedParticipant,
    idempotencyKey: string
  ) {
    const { data, error } = await supabase.rpc("award_activity_points", {
      p_activity_id: selectedId,
      p_participant_id: participant.id,
      p_points: Number(pointsOverride) || current?.default_points || 10,
      p_idempotency_key: idempotencyKey,
    });
    if (error) return { ok: false, message: error.message };
    return {
      ok: Boolean(data?.ok),
      duplicate: Boolean(data?.duplicate),
      message: data?.message || "Points awarded.",
    };
  }

  async function handleAwardTeam() {
    if (submittingTeamRef.current) return;
    submittingTeamRef.current = true;
    setSubmittingTeam(true);
    setTeamMsg(null);
    const key = teamKeyRef.current ?? generateIdempotencyKey();
    teamKeyRef.current = key;
    try {
      const { data, error } = await supabase.rpc("award_activity_points", {
        p_activity_id: selectedId,
        p_company_id: selectedCompanyId,
        p_points: Number(pointsOverride) || current?.default_points || 20,
        p_idempotency_key: key,
      });
      if (!error && data?.ok) {
        teamKeyRef.current = null;
      }
      setTeamMsg(error ? error.message : data?.message || "Team points awarded.");
    } finally {
      submittingTeamRef.current = false;
      setSubmittingTeam(false);
    }
  }

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Activity Scoring
        </h1>
        <p className="text-sm text-slate-500">
          Record points for AI Treasure Hunt, Talent Show, Campfire, and custom activities.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4" />
            <span>Select Activity &amp; Points</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <select
            value={selectedId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedId(id);
              const found = activities.find((a) => a.id === id);
              if (found) setPointsOverride(String(found.default_points));
              setTeamMsg(null);
            }}
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium"
          >
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.scope} · {a.default_points} pts)
              </option>
            ))}
          </select>

          <Input
            type="number"
            value={pointsOverride}
            onChange={(e) => setPointsOverride(e.target.value)}
            placeholder="Points"
          />
        </CardContent>
      </Card>

      {current?.scope === "team" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Award Team / House Points
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <select
              value={selectedCompanyId}
              onChange={(e) => {
                setSelectedCompanyId(e.target.value);
                teamKeyRef.current = null;
                setTeamMsg(null);
              }}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button
              className="w-full"
              onClick={handleAwardTeam}
              disabled={submittingTeam}
            >
              {submittingTeam
                ? "Awarding..."
                : `Award Team Points (+${pointsOverride || current.default_points})`}
            </Button>
            {teamMsg && (
              <p className="text-sm font-medium text-emerald-700">{teamMsg}</p>
            )}
          </CardContent>
        </Card>
      ) : (
        current && (
          <VolunteerScanFlow
            actionLabel={`Award +${pointsOverride || current.default_points} pts`}
            onConfirm={handleConfirmIndividual}
          />
        )
      )}
    </div>
  );
}
