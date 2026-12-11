"use client";

import { useEffect, useState } from "react";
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

interface TxRow {
  id: string;
  participant_name: string;
  current_passport: string | null;
  category: string;
  points: number;
  performance_tier: string | null;
  status: string;
  reason: string | null;
  awarded_by_name: string;
  awarded_at: string;
}

export default function AdminScoringPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<TxRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newPoints, setNewPoints] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase.rpc("get_score_transactions_with_actors", {
      p_limit: 150,
    });
    setRows((data as TxRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleOverride(
    txId: string,
    action: "correct" | "revoke",
    pts: number
  ) {
    setError(null);
    if (!reason.trim()) {
      setError("Please enter a mandatory audit reason.");
      return;
    }
    const { error: err } = await supabase.rpc("override_score", {
      p_transaction_id: txId,
      p_action: action,
      p_new_points: pts,
      p_reason: reason.trim(),
    });
    if (err) {
      setError(err.message);
      return;
    }
    setEditingId(null);
    setReason("");
    setNewPoints("");
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Score Ledger &amp; Overrides
        </h1>
        <p className="text-sm text-slate-500">
          Shows every score awarded, the volunteer/organiser who marked it, and override controls.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recent Individual Score Transactions</CardTitle>
          <CardDescription>Showing latest 150 ledger entries.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {rows.map((r) => (
            <div key={r.id} className="py-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium text-slate-900">
                    {r.participant_name}{" "}
                    <span className="font-mono text-xs text-slate-500">
                      {r.current_passport}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    {r.category.replace("_", " ")}
                    {r.performance_tier ? ` (${r.performance_tier})` : ""} ·{" "}
                    <strong className="text-slate-700">
                      Marked by: {r.awarded_by_name}
                    </strong>{" "}
                    · {new Date(r.awarded_at).toLocaleString()}
                    {r.reason ? ` · Note: ${r.reason}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{r.points} pts</span>
                  <Badge
                    variant={
                      r.status === "active"
                        ? "success"
                        : r.status === "corrected"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {r.status}
                  </Badge>
                  {r.status === "active" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(editingId === r.id ? null : r.id);
                        setNewPoints(String(r.points));
                      }}
                    >
                      Override
                    </Button>
                  )}
                </div>
              </div>

              {editingId === r.id && (
                <div className="flex flex-wrap gap-2 rounded-lg bg-slate-50 p-3">
                  <Input
                    type="number"
                    className="w-28"
                    value={newPoints}
                    onChange={(e) => setNewPoints(e.target.value)}
                    placeholder="New pts"
                  />
                  <Input
                    className="flex-1 min-w-[200px]"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Mandatory audit reason..."
                  />
                  <Button
                    size="sm"
                    onClick={() =>
                      handleOverride(r.id, "correct", Number(newPoints) || 0)
                    }
                  >
                    Save Correction
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleOverride(r.id, "revoke", 0)}
                  >
                    Revoke
                  </Button>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
