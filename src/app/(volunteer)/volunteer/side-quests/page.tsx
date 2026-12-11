"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  VolunteerScanFlow,
  type ResolvedParticipant,
} from "@/components/scan/volunteer-scan-flow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SideQuest {
  id: string;
  title: string;
  difficulty: string;
  company_points: number;
  individual_points: number;
}

export default function VolunteerSideQuestsPage() {
  const supabase = createClient();
  const [quests, setQuests] = useState<SideQuest[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    supabase
      .from("side_quests")
      .select("id, title, difficulty, company_points, individual_points")
      .eq("is_active", true)
      .order("difficulty")
      .order("title")
      .then(({ data }) => {
        const list = (data as SideQuest[]) || [];
        setQuests(list);
        if (list.length > 0) setSelectedId(list[0].id);
      });
  }, [supabase]);

  async function handleConfirmQuest(
    participant: ResolvedParticipant,
    idempotencyKey: string
  ) {
    const { data, error } = await supabase.rpc("complete_side_quest", {
      p_side_quest_id: selectedId,
      p_participant_id: participant.id,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: Boolean(data?.ok),
      duplicate: Boolean(data?.duplicate),
      message: data?.message || "Side quest recorded.",
    };
  }

  const currentQuest = quests.find((q) => q.id === selectedId);

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Side Quest Scoring
        </h1>
        <p className="text-sm text-slate-500">
          Each side quest can be completed once per company. Individual credit is recorded separately; company bonus is capped at 10 points.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4" />
            <span>Select Side Quest</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {quests.map((q) => (
              <option key={q.id} value={q.id}>
                [{q.difficulty.toUpperCase()}] {q.title} (+{q.individual_points}{" "}
                pts)
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {currentQuest && (
        <VolunteerScanFlow
          actionLabel={`Complete Quest (+${currentQuest.individual_points} pts)`}
          disabled={!selectedId}
          onConfirm={handleConfirmQuest}
          offlineRpc={{
            rpcName: "complete_side_quest",
            buildParams: (p) => ({
              p_side_quest_id: selectedId,
              p_participant_id: p.id,
            }),
            label: (p) => `${currentQuest.title}: ${p.full_name}`,
          }}
        />
      )}
    </div>
  );
}
