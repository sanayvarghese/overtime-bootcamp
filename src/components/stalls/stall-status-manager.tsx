"use client";

import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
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

type StallStatus = "open" | "in_session" | "closed";

interface StallWithStatus {
  id: string;
  stall_number: number;
  role_title: string;
  stall_live_status: {
    status: StallStatus;
    next_batch_at: string | null;
    updated_at: string;
  } | null;
}

const statusBadgeVariant: Record<StallStatus, "success" | "warning" | "danger"> =
  {
    open: "success",
    in_session: "warning",
    closed: "danger",
  };

const statusLabel: Record<StallStatus, string> = {
  open: "Open / Free",
  in_session: "In Session",
  closed: "Closed / On Break",
};

export function StallStatusManager() {
  const supabase = createClient();
  const [stalls, setStalls] = useState<StallWithStatus[]>([]);
  const [countdown, setCountdown] = useState<string>("15");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadStalls() {
    const { data, error: err } = await supabase
      .from("stalls")
      .select(
        "id, stall_number, role_title, stall_live_status(status, next_batch_at, updated_at)"
      )
      .eq("is_active", true)
      .order("stall_number", { ascending: true });

    if (err) {
      setError(err.message);
      return;
    }

    setStalls((data as unknown as StallWithStatus[]) || []);
  }

  useEffect(() => {
    loadStalls();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateStatus(stallId: string, nextStatus: StallStatus) {
    setError(null);
    setSavingId(stallId);
    try {
      const mins =
        nextStatus === "in_session" ? Number(countdown) || null : null;
      const { error: rpcErr } = await supabase.rpc("set_stall_status", {
        p_stall_id: stallId,
        p_status: nextStatus,
        p_countdown_minutes: mins,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      await loadStalls();
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
            <Radio className="h-5 w-5" />
            <span>Live Stall Status Control</span>
          </h1>
          <p className="text-sm text-slate-500">
            Updates propagate live to the participant campus map.
          </p>
        </div>

        <div className="w-56 space-y-1">
          <Label htmlFor="countdown" className="text-xs">
            In-Session Countdown (mins)
          </Label>
          <Input
            id="countdown"
            type="number"
            min={1}
            max={120}
            value={countdown}
            onChange={(e) => setCountdown(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {stalls.map((s) => {
          const currentStatus: StallStatus =
            s.stall_live_status?.status || "closed";
          const isSaving = savingId === s.id;

          return (
            <Card key={s.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">
                      Stall #{s.stall_number}: {s.role_title}
                    </CardTitle>
                    {s.stall_live_status?.updated_at && (
                      <CardDescription className="text-xs">
                        Updated{" "}
                        {new Date(
                          s.stall_live_status.updated_at
                        ).toLocaleTimeString()}
                      </CardDescription>
                    )}
                  </div>
                  <Badge variant={statusBadgeVariant[currentStatus]}>
                    {statusLabel[currentStatus]}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2">
                <Button
                  size="sm"
                  variant={currentStatus === "open" ? "default" : "outline"}
                  onClick={() => updateStatus(s.id, "open")}
                  disabled={isSaving}
                >
                  Open
                </Button>
                <Button
                  size="sm"
                  variant={
                    currentStatus === "in_session" ? "default" : "outline"
                  }
                  onClick={() => updateStatus(s.id, "in_session")}
                  disabled={isSaving}
                >
                  In Session
                </Button>
                <Button
                  size="sm"
                  variant={
                    currentStatus === "closed" ? "destructive" : "outline"
                  }
                  onClick={() => updateStatus(s.id, "closed")}
                  disabled={isSaving}
                >
                  Closed
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
