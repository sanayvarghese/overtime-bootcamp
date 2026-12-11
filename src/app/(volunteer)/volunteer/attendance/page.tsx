"use client";

import { useEffect, useState } from "react";
import { BookCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  VolunteerScanFlow,
  type ResolvedParticipant,
} from "@/components/scan/volunteer-scan-flow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Workshop {
  id: string;
  code: string;
  title: string;
  venue: string | null;
  points: number;
}

const STORAGE_KEY = "overtime26_selected_workshop";

export default function VolunteerAttendancePage() {
  const supabase = createClient();
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    supabase
      .from("workshops")
      .select("id, code, title, venue, points")
      .eq("is_active", true)
      .order("code", { ascending: true })
      .then(({ data }) => {
        const list = (data as Workshop[]) || [];
        setWorkshops(list);
        const saved =
          typeof window !== "undefined"
            ? localStorage.getItem(STORAGE_KEY)
            : null;
        if (saved && list.some((w) => w.id === saved)) {
          setSelectedId(saved);
        } else if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      });
  }, [supabase]);

  function handleSelectWorkshop(id: string) {
    setSelectedId(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, id);
    }
  }

  async function handleConfirmAttendance(
    participant: ResolvedParticipant,
    idempotencyKey: string
  ) {
    const { data, error } = await supabase.rpc("record_workshop_attendance", {
      p_workshop_id: selectedId,
      p_participant_id: participant.id,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: Boolean(data?.ok),
      duplicate: Boolean(data?.duplicate),
      message: data?.message || "Attendance processed.",
    };
  }

  const selectedWorkshop = workshops.find((w) => w.id === selectedId);

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Workshop Attendance
        </h1>
        <p className="text-sm text-slate-500">
          Select a workshop, scan the participant&apos;s passport, and confirm check-in.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <BookCheck className="h-4 w-4" />
            <span>Select Workshop</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <select
            value={selectedId}
            onChange={(e) => handleSelectWorkshop(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900"
          >
            {workshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title} ({w.venue || "TBD"} · +{w.points} pts)
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {selectedWorkshop && (
        <VolunteerScanFlow
          actionLabel={`Mark Present (+${selectedWorkshop.points} pts)`}
          disabled={!selectedId}
          onConfirm={handleConfirmAttendance}
          offlineRpc={{
            rpcName: "record_workshop_attendance",
            buildParams: (p) => ({
              p_workshop_id: selectedId,
              p_participant_id: p.id,
            }),
            label: (p) => `${selectedWorkshop.title}: ${p.full_name}`,
          }}
        />
      )}
    </div>
  );
}
