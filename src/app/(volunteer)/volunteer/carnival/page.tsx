"use client";

import { useEffect, useState } from "react";
import { Award } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  VolunteerScanFlow,
  type ResolvedParticipant,
} from "@/components/scan/volunteer-scan-flow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Stall {
  id: string;
  stall_number: number;
  role_title: string;
  tier_points_override: Record<string, number> | null;
}

interface Tier {
  id: string;
  code: string;
  label: string;
  default_points: number;
}

const STORAGE_KEY = "overtime26_selected_stall";

export default function VolunteerCarnivalPage() {
  const supabase = createClient();
  const [stalls, setStalls] = useState<Stall[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [selectedStallId, setSelectedStallId] = useState<string>("");
  const [selectedTierCode, setSelectedTierCode] = useState<string>("participation");

  useEffect(() => {
    Promise.all([
      supabase
        .from("stalls")
        .select("id, stall_number, role_title, tier_points_override")
        .eq("is_active", true)
        .order("stall_number", { ascending: true }),
      supabase
        .from("performance_tiers")
        .select("id, code, label, default_points")
        .order("sort_order", { ascending: true }),
    ]).then(([stallsRes, tiersRes]) => {
      const stallList = (stallsRes.data as Stall[]) || [];
      const tierList = (tiersRes.data as Tier[]) || [];
      setStalls(stallList);
      setTiers(tierList);

      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem(STORAGE_KEY)
          : null;
      if (saved && stallList.some((s) => s.id === saved)) {
        setSelectedStallId(saved);
      } else if (stallList.length > 0) {
        setSelectedStallId(stallList[0].id);
      }
      if (tierList.length > 0) {
        setSelectedTierCode(tierList[0].code);
      }
    });
  }, [supabase]);

  function handleSelectStall(id: string) {
    setSelectedStallId(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, id);
    }
  }

  const currentStall = stalls.find((s) => s.id === selectedStallId);

  function getPointsForTier(tier: Tier): number {
    const override = currentStall?.tier_points_override?.[tier.code];
    return typeof override === "number" ? override : tier.default_points;
  }

  async function handleConfirmScore(
    participant: ResolvedParticipant,
    idempotencyKey: string
  ) {
    const { data, error } = await supabase.rpc("record_carnival_result", {
      p_stall_id: selectedStallId,
      p_participant_id: participant.id,
      p_tier_code: selectedTierCode,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: Boolean(data?.ok),
      duplicate: Boolean(data?.duplicate),
      message: data?.message || "Score recorded.",
    };
  }

  const activeTier = tiers.find((t) => t.code === selectedTierCode);
  const activePoints = activeTier ? getPointsForTier(activeTier) : 0;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          AI Career Carnival Scoring
        </h1>
        <p className="text-sm text-slate-500">
          Select your stall, scan the participant&apos;s passport, and assign their performance tier.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Award className="h-4 w-4" />
            <span>Select Assigned Stall</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <select
            value={selectedStallId}
            onChange={(e) => handleSelectStall(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {stalls.map((s) => (
              <option key={s.id} value={s.id}>
                Stall #{s.stall_number}: {s.role_title}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {currentStall && (
        <VolunteerScanFlow
          actionLabel={`Award ${activeTier?.label || "Tier"} (+${activePoints} pts)`}
          canConfirm={!!selectedTierCode}
          disabled={!selectedStallId}
          offlineRpc={{
            rpcName: "record_carnival_result",
            buildParams: (p) => ({
              p_stall_id: selectedStallId,
              p_participant_id: p.id,
              p_tier_code: selectedTierCode,
            }),
            label: (p) =>
              `Stall #${currentStall.stall_number} (${activeTier?.label}): ${p.full_name}`,
          }}
          renderOutcomeControls={() => (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600">
                Select Performance Tier
              </p>
              <div className="grid grid-cols-3 gap-2">
                {tiers.map((tier) => {
                  const pts = getPointsForTier(tier);
                  const active = selectedTierCode === tier.code;
                  return (
                    <button
                      key={tier.code}
                      type="button"
                      onClick={() => setSelectedTierCode(tier.code)}
                      className={cn(
                        "rounded-xl border p-3 text-center transition-all",
                        active
                          ? "btn-iridescent border-transparent text-white"
                          : "border-violet-200/60 bg-white/60 text-slate-900 hover:bg-violet-50"
                      )}
                    >
                      <p className="text-xs font-semibold">{tier.label}</p>
                      <p
                        className={cn(
                          "text-xs mt-0.5",
                          active ? "text-white/75" : "text-slate-500"
                        )}
                      >
                        +{pts} pts
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          onConfirm={handleConfirmScore}
        />
      )}
    </div>
  );
}
