"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface HistoryRow {
  id: string;
  participant_name: string;
  registration_id: string;
  passport_number: string;
  previous_passport_number: string | null;
  status: "active" | "replaced" | "revoked";
  replacement_reason: string | null;
  assigned_by_name: string;
  revoked_by_name: string | null;
  assigned_at: string;
  revoked_at: string | null;
}

export default function AdminPassportHistoryPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<HistoryRow[]>([]);

  useEffect(() => {
    supabase
      .rpc("get_passport_history_with_actors", { p_limit: 200 })
      .then(({ data }) => {
        setRows((data as HistoryRow[]) || []);
      });
  }, [supabase]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Passport Assignment History
        </h1>
        <p className="text-sm text-slate-500">
          Complete audit history of all active, replaced, and revoked passports with volunteer attribution.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">Participant</th>
                <th className="py-2 pr-3">Passport</th>
                <th className="py-2 pr-3">Previous</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Assigned By</th>
                <th className="py-2 pr-3">Revoked By</th>
                <th className="py-2 pr-3">Reason</th>
                <th className="py-2">Assigned At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium text-slate-900">
                      {r.participant_name}
                    </p>
                    <p className="text-xs text-slate-500">{r.registration_id}</p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs font-semibold">
                    {r.passport_number}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">
                    {r.previous_passport_number || "—"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Badge
                      variant={
                        r.status === "active"
                          ? "success"
                          : r.status === "replaced"
                            ? "warning"
                            : "danger"
                      }
                    >
                      {r.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-700">
                    {r.assigned_by_name}
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-700">
                    {r.revoked_by_name || "—"}
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-600">
                    {r.replacement_reason || "Initial assignment"}
                  </td>
                  <td className="py-2.5 text-xs text-slate-500">
                    {new Date(r.assigned_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
